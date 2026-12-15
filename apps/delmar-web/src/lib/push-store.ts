import fs from 'node:fs';
import path from 'node:path';
import webpush from 'web-push';

/**
 * Notificações Web Push para os clientes (promoções, descontos, avisos).
 * Open source (web-push, MIT) e sem serviços pagos: usa os serviços de push
 * dos próprios navegadores. As chaves VAPID vêm do Coolify ou são geradas
 * uma vez e guardadas no volume de dados.
 */

const dataDir = () => path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const subsFile = () => path.join(dataDir(), 'push-subscriptions.json');
const logFile = () => path.join(dataDir(), 'push-log.json');
const keysFile = () => path.join(dataDir(), 'vapid.json');

export const MAX_SUBSCRIPTIONS = 20000;

export interface PushSubscriptionRecord {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  createdAt: string;
}

export interface PushLogEntry {
  sentAt: string;
  title: string;
  body: string;
  url: string;
  by: string;
  role: string;
  delivered: number;
  removed: number;
  failed: number;
}

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, value: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, file);
}

export function getVapidKeys(): { publicKey: string; privateKey: string } {
  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (envPub && envPriv) return { publicKey: envPub, privateKey: envPriv };
  const stored = readJson<{ publicKey?: string; privateKey?: string }>(keysFile(), {});
  if (stored.publicKey && stored.privateKey) return { publicKey: stored.publicKey, privateKey: stored.privateKey };
  const generated = webpush.generateVAPIDKeys();
  writeJson(keysFile(), generated);
  return generated;
}

function configure() {
  const { publicKey, privateKey } = getVapidKeys();
  const contact = process.env.VAPID_SUBJECT?.trim() || 'mailto:ricardo@cylindermargin.cloud';
  webpush.setVapidDetails(contact, publicKey, privateKey);
}

let chain: Promise<unknown> = Promise.resolve();
function serialize<T>(task: () => T | Promise<T>): Promise<T> {
  const r = chain.then(task);
  chain = r.catch(() => undefined);
  return r;
}

export function validSubscription(v: unknown): PushSubscriptionRecord | null {
  const s = v as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (!s || typeof s.endpoint !== 'string' || s.endpoint.length > 1000) return null;
  try {
    const u = new URL(s.endpoint);
    if (u.protocol !== 'https:') return null;
  } catch {
    return null;
  }
  const p256dh = s.keys?.p256dh, auth = s.keys?.auth;
  if (typeof p256dh !== 'string' || typeof auth !== 'string') return null;
  if (!/^[A-Za-z0-9_-]{20,200}={0,2}$/.test(p256dh) || !/^[A-Za-z0-9_-]{8,100}={0,2}$/.test(auth)) return null;
  return { endpoint: s.endpoint, keys: { p256dh, auth }, createdAt: new Date().toISOString() };
}

export function addSubscription(sub: PushSubscriptionRecord) {
  return serialize(() => {
    const all = readJson<PushSubscriptionRecord[]>(subsFile(), []);
    if (all.some((s) => s.endpoint === sub.endpoint)) return { ok: true, total: all.length };
    if (all.length >= MAX_SUBSCRIPTIONS) throw new Error('Limite de inscrições atingido.');
    all.push(sub);
    writeJson(subsFile(), all);
    return { ok: true, total: all.length };
  });
}

export function removeSubscription(endpoint: string) {
  return serialize(() => {
    const all = readJson<PushSubscriptionRecord[]>(subsFile(), []);
    const next = all.filter((s) => s.endpoint !== endpoint);
    if (next.length !== all.length) writeJson(subsFile(), next);
    return { ok: true };
  });
}

export function pushStats() {
  return {
    subscribers: readJson<PushSubscriptionRecord[]>(subsFile(), []).length,
    history: readJson<PushLogEntry[]>(logFile(), []).slice(0, 20),
  };
}

export async function sendToAll(msg: { title: string; body: string; url: string }, by: { name: string; role: string }): Promise<PushLogEntry> {
  configure();
  const subs = readJson<PushSubscriptionRecord[]>(subsFile(), []);
  const payload = JSON.stringify({ title: msg.title, body: msg.body, url: msg.url });
  const dead = new Set<string>();
  let delivered = 0, failed = 0;
  const queue = [...subs];
  const workers = Array.from({ length: Math.min(10, queue.length) }, async () => {
    for (let s = queue.shift(); s; s = queue.shift()) {
      try {
        await webpush.sendNotification(s, payload, { TTL: 86400, urgency: 'normal' });
        delivered++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.add(s.endpoint);
        else failed++;
      }
    }
  });
  await Promise.all(workers);
  const entry: PushLogEntry = { sentAt: new Date().toISOString(), ...msg, by: by.name, role: by.role, delivered, removed: dead.size, failed };
  await serialize(() => {
    if (dead.size) writeJson(subsFile(), readJson<PushSubscriptionRecord[]>(subsFile(), []).filter((s) => !dead.has(s.endpoint)));
    const log = readJson<PushLogEntry[]>(logFile(), []);
    log.unshift(entry);
    writeJson(logFile(), log.slice(0, 200));
  });
  return entry;
}
