import { cookies } from 'next/headers';
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const STAFF_COOKIE_NAME = 'delmar_staff_session';

interface ResetEntry {
  tokenHash: string;
  expiresAt: number;
  usedAt?: string;
  createdAt: string;
}

interface StaffAuthStore {
  passwordHash?: string;
  sessionEpoch: number;
  resets: ResetEntry[];
}

function getAuthFilePath(): string {
  const dataDir = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
  return path.join(dataDir, 'staff-auth.json');
}

function readAuthStore(): StaffAuthStore {
  try {
    const raw = fs.readFileSync(getAuthFilePath(), 'utf8');
    const parsed = JSON.parse(raw);
    return {
      passwordHash: typeof parsed.passwordHash === 'string' ? parsed.passwordHash : undefined,
      sessionEpoch: typeof parsed.sessionEpoch === 'number' ? parsed.sessionEpoch : 1,
      resets: Array.isArray(parsed.resets) ? parsed.resets : [],
    };
  } catch {
    return { sessionEpoch: 1, resets: [] };
  }
}

function writeAuthStore(store: StaffAuthStore): void {
  const filePath = getAuthFilePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true, mode: 0o700 });
  fs.writeFileSync(filePath, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function hashScrypt(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScrypt(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  if (!salt || !hex) return false;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

export function getExpectedPin(): string {
  const v = process.env.ADMIN_PASSWORD?.trim() || process.env.ADMIN_PANEL_PIN?.trim() || '';
  return v.length >= 16 ? v : '';
}

export function sameSecret(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function hasStaffPasswordConfigured(): boolean {
  const store = readAuthStore();
  return Boolean(store.passwordHash || getExpectedPin());
}

export function verifyStaffPassword(input: string): boolean {
  const store = readAuthStore();
  if (store.passwordHash) {
    return verifyScrypt(input, store.passwordHash);
  }
  const secret = getExpectedPin();
  if (!secret) return false;
  return sameSecret(input, secret);
}

function getSigningSecret(store: StaffAuthStore): string {
  const base = store.passwordHash || getExpectedPin();
  if (!base) return '';
  return `${base}:${store.sessionEpoch}`;
}

const signWith = (s: string, key: string) => createHmac('sha256', key).update(s).digest('hex');

export function createStaffSession(): string {
  const store = readAuthStore();
  const key = getSigningSecret(store);
  const body = `${Date.now() + 8 * 3600000}.${randomBytes(24).toString('hex')}.${store.sessionEpoch}`;
  return `${body}.${signWith(body, key)}`;
}

export async function isStaffAuthenticated(): Promise<boolean> {
  try {
    const store = readAuthStore();
    const key = getSigningSecret(store);
    if (!key) return false;
    const v = (await cookies()).get(STAFF_COOKIE_NAME)?.value;
    if (!v) return false;
    const parts = v.split('.');
    if (parts.length !== 4) return false;
    const [expStr, rnd, epochStr, sig] = parts;
    if (Number(expStr) < Date.now()) return false;
    if (Number(epochStr) !== store.sessionEpoch) return false;
    return sameSecret(sig, signWith(`${expStr}.${rnd}.${epochStr}`, key));
  } catch {
    return false;
  }
}

export function createStaffRecoveryLink(baseOrigin: string, ttlMinutes = 30) {
  const now = Date.now();
  const expiresAt = now + ttlMinutes * 60000;
  const token = randomBytes(32).toString('hex');
  const store = readAuthStore();
  store.resets = store.resets.filter((r) => r.expiresAt > now && !r.usedAt);
  store.resets.push({
    tokenHash: hashToken(token),
    expiresAt,
    createdAt: new Date(now).toISOString(),
  });
  writeAuthStore(store);

  const cleanOrigin = baseOrigin.replace(/\/$/, '');
  const url = `${cleanOrigin}/painel?reset=${token}`;
  const msg = `Casa Delmar (Loja 3206) — Link temporário e de utilização única para redefinir a senha (válido por ${ttlMinutes} minutos):\n${url}`;
  return {
    url,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(msg)}`,
    expiresAt: new Date(expiresAt).toISOString(),
    ttlMinutes,
  };
}

export function validateStaffRecoveryToken(token: string): { valid: boolean; expiresAt?: string; error?: string } {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    return { valid: false, error: 'Ligação de recuperação inválida.' };
  }
  const now = Date.now();
  const th = hashToken(token);
  const store = readAuthStore();
  const entry = store.resets.find((r) => r.tokenHash === th);
  if (!entry || entry.usedAt || entry.expiresAt <= now) {
    return { valid: false, error: 'Esta ligação de recuperação expirou ou já foi utilizada.' };
  }
  return { valid: true, expiresAt: new Date(entry.expiresAt).toISOString() };
}

export function confirmStaffPasswordReset(token: string, newPassword: string): { ok: boolean; error?: string; status?: number } {
  if (!/^[a-f0-9]{64}$/.test(token)) {
    return { ok: false, status: 400, error: 'Ligação de recuperação inválida.' };
  }
  if (typeof newPassword !== 'string' || newPassword.length < 16 || newPassword.length > 256) {
    return { ok: false, status: 400, error: 'A nova senha deve ter entre 16 e 256 caracteres.' };
  }
  const now = Date.now();
  const th = hashToken(token);
  const store = readAuthStore();
  const entry = store.resets.find((r) => r.tokenHash === th);
  if (!entry || entry.usedAt || entry.expiresAt <= now) {
    return { ok: false, status: 410, error: 'Esta ligação de recuperação expirou ou já foi utilizada.' };
  }

  entry.usedAt = new Date(now).toISOString();
  store.resets = store.resets.filter((r) => r.tokenHash === th || (r.usedAt && r.expiresAt > now));
  store.passwordHash = hashScrypt(newPassword);
  store.sessionEpoch = (store.sessionEpoch || 1) + 1;
  writeAuthStore(store);
  return { ok: true };
}
