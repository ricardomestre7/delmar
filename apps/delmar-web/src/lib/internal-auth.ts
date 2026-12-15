import { cookies } from 'next/headers';
import { createHash, createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { STORE_PROFILE } from './store-data';
import { buildConfirmationEmailHtml, buildRecoveryEmailHtml, sendInstitutionalEmail } from './smtp-mailer';

export const STAFF_COOKIE_NAME = 'delmar_staff_session';

interface ResetEntry {
  tokenHash: string;
  expiresAt: number;
  usedAt?: string;
  createdAt: string;
}

export type StaffRole = 'encarregado' | 'moderador' | 'suporte';

export interface StaffModerator {
  id: string;
  name: string;
  username: string;
  passwordHash: string;
  active: boolean;
  createdAt: string;
}

export interface StaffSession {
  role: StaffRole;
  id: string;
  name: string;
}

interface StaffAuthStore {
  passwordHash?: string;
  sessionEpoch: number;
  resets: ResetEntry[];
  moderators: StaffModerator[];
}

export const MAX_MODERATORS = 20;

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
      moderators: Array.isArray(parsed.moderators) ? parsed.moderators : [],
    };
  } catch {
    return { sessionEpoch: 1, resets: [], moderators: [] };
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

/**
 * Sessão assinada. Formato: exp.rnd.epoch.role.uid.sig
 * role = "o" (encarregado) ou "m" (moderador). Sessões antigas com 4 partes
 * (exp.rnd.epoch.sig) continuam válidas como encarregado.
 */
export function createStaffSession(role: StaffRole = 'encarregado', uid = '-'): string {
  const store = readAuthStore();
  const key = getSigningSecret(store);
  const r = role === 'moderador' ? 'm' : role === 'suporte' ? 's' : 'o';
  const safeUid = /^[a-zA-Z0-9-]{1,64}$/.test(uid) ? uid : '-';
  const body = `${Date.now() + 8 * 3600000}.${randomBytes(24).toString('hex')}.${store.sessionEpoch}.${r}.${safeUid}`;
  return `${body}.${signWith(body, key)}`;
}

export async function getStaffSession(): Promise<StaffSession | null> {
  try {
    const store = readAuthStore();
    const key = getSigningSecret(store);
    if (!key) return null;
    const v = (await cookies()).get(STAFF_COOKIE_NAME)?.value;
    if (!v) return null;
    const parts = v.split('.');
    if (parts.length !== 4 && parts.length !== 6) return null;
    const sig = parts[parts.length - 1];
    const body = parts.slice(0, -1).join('.');
    const [expStr, , epochStr] = parts;
    if (Number(expStr) < Date.now()) return null;
    if (Number(epochStr) !== store.sessionEpoch) return null;
    if (!sameSecret(sig, signWith(body, key))) return null;
    if (parts.length === 4 || parts[3] === 'o') return { role: 'encarregado', id: '-', name: 'Encarregado' };
    if (parts[3] === 's') return getSupportPassword() ? { role: 'suporte', id: '-', name: 'Suporte técnico CylinderMargin' } : null;
    if (parts[3] !== 'm') return null;
    const mod = store.moderators.find((m) => m.id === parts[4]);
    if (!mod || !mod.active) return null;
    return { role: 'moderador', id: mod.id, name: mod.name };
  } catch {
    return null;
  }
}

/** Qualquer membro da equipa com sessão válida (encarregado ou moderador ativo). */
export async function isStaffAuthenticated(): Promise<boolean> {
  return Boolean(await getStaffSession());
}

/** Sessão com um dos papéis indicados, ou null. */
export async function staffWithRole(roles: StaffRole[]): Promise<StaffSession | null> {
  const s = await getStaffSession();
  return s && roles.includes(s.role) ? s : null;
}

/** Senha do suporte técnico CylinderMargin: definida só no Coolify (SUPPORT_PASSWORD, mínimo 16). */
export function getSupportPassword(): string {
  const v = process.env.SUPPORT_PASSWORD?.trim() || '';
  return v.length >= 16 ? v : '';
}

/** Apenas o encarregado da loja. */
export async function isOwnerAuthenticated(): Promise<boolean> {
  return (await getStaffSession())?.role === 'encarregado';
}

const USERNAME_RE = /^[a-z0-9._-]{3,40}$/;
export function normalizeUsername(v: unknown): string {
  return String(v ?? '').trim().toLowerCase();
}

/** Login: utilizador vazio = encarregado; caso contrário, moderador ativo. */
export function verifyStaffLogin(username: string, password: string): StaffSession | null {
  const u = normalizeUsername(username);
  if (u === 'suporte') {
    const sp = getSupportPassword();
    return sp && sameSecret(password, sp) ? { role: 'suporte', id: '-', name: 'Suporte técnico CylinderMargin' } : null;
  }
  if (!u || u === 'encarregado') {
    return verifyStaffPassword(password) ? { role: 'encarregado', id: '-', name: 'Encarregado' } : null;
  }
  const store = readAuthStore();
  const mod = store.moderators.find((m) => m.username === u);
  if (!mod) {
    verifyScrypt(password, `${'0'.repeat(32)}:${'0'.repeat(128)}`); // tempo de resposta uniforme
    return null;
  }
  if (!mod.active || !verifyScrypt(password, mod.passwordHash)) return null;
  return { role: 'moderador', id: mod.id, name: mod.name };
}

export function listModerators(): Array<Omit<StaffModerator, 'passwordHash'>> {
  return readAuthStore().moderators.map(({ passwordHash: _ph, ...rest }) => rest);
}

export function createModerator(name: string, username: string, password: string): Omit<StaffModerator, 'passwordHash'> {
  const cleanName = String(name || '').trim();
  const u = normalizeUsername(username);
  if (cleanName.length < 2 || cleanName.length > 80) throw new Error('Indique o nome da moderadora (2 a 80 caracteres).');
  if (!USERNAME_RE.test(u) || u === 'encarregado' || u === 'suporte') throw new Error('Utilizador inválido: 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado.');
  if (typeof password !== 'string' || password.length < 12 || password.length > 256) throw new Error('A senha da moderadora deve ter entre 12 e 256 caracteres.');
  const store = readAuthStore();
  if (store.moderators.length >= MAX_MODERATORS) throw new Error(`Limite de ${MAX_MODERATORS} moderadoras atingido.`);
  if (store.moderators.some((m) => m.username === u)) throw new Error('Esse utilizador já existe.');
  const mod: StaffModerator = { id: randomUUID(), name: cleanName, username: u, passwordHash: hashScrypt(password), active: true, createdAt: new Date().toISOString() };
  store.moderators.push(mod);
  writeAuthStore(store);
  const { passwordHash: _ph, ...rest } = mod;
  return rest;
}

export function updateModerator(id: string, changes: { active?: boolean; password?: string }): boolean {
  const store = readAuthStore();
  const mod = store.moderators.find((m) => m.id === id);
  if (!mod) return false;
  if (typeof changes.active === 'boolean') mod.active = changes.active;
  if (changes.password !== undefined) {
    if (typeof changes.password !== 'string' || changes.password.length < 12 || changes.password.length > 256) throw new Error('A senha da moderadora deve ter entre 12 e 256 caracteres.');
    mod.passwordHash = hashScrypt(changes.password);
  }
  writeAuthStore(store);
  return true;
}

export function removeModerator(id: string): boolean {
  const store = readAuthStore();
  const before = store.moderators.length;
  store.moderators = store.moderators.filter((m) => m.id !== id);
  if (store.moderators.length === before) return false;
  writeAuthStore(store);
  return true;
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

export function getVerifiedAdminEmail(): string {
  const raw = (process.env.ADMIN_EMAIL || process.env.STORE_ADMIN_EMAIL || STORE_PROFILE.email || '').trim().toLowerCase();
  return raw;
}

export function getVerifiedAdminPhone(): string {
  return (process.env.ADMIN_PHONE || STORE_PROFILE.phoneFormatted || '').trim();
}

export async function requestAutonomousPasswordRecovery(
  submittedEmail: string,
  baseOrigin: string
): Promise<{ dispatched: boolean; emailSent: boolean; phoneSent: boolean }> {
  const clean = String(submittedEmail || '').trim().toLowerCase();
  const verified = getVerifiedAdminEmail();
  if (!clean || !verified || !sameSecret(clean, verified)) {
    return { dispatched: false, emailSent: false, phoneSent: false };
  }

  const link = createStaffRecoveryLink(baseOrigin, 30);
  let emailSent = false;
  try {
    const res = await sendInstitutionalEmail({
      to: verified,
      subject: `${STORE_PROFILE.name} (Loja ${STORE_PROFILE.code}) — Redefinir palavra-passe`,
      text:
        `${STORE_PROFILE.name} (Loja ${STORE_PROFILE.code})\n\n` +
        `Recebemos um pedido para redefinir a sua palavra-passe administrativa.\n` +
        `Aceda ao link temporário (válido por 30 minutos, utilização única):\n${link.url}\n\n` +
        `Se não solicitou esta alteração, ignore este e-mail.`,
      html: buildRecoveryEmailHtml({
        storeName: STORE_PROFILE.name,
        storeSubtitle: STORE_PROFILE.brand,
        storeCode: STORE_PROFILE.code,
        resetUrl: link.url,
        ttlMinutes: link.ttlMinutes,
        supportPhone: getVerifiedAdminPhone(),
        supportEmail: verified,
      }),
    });
    emailSent = res.sent;
  } catch {
    emailSent = false;
  }

  let phoneSent = false;
  const phoneWebhook = (process.env.RECOVERY_PHONE_WEBHOOK_URL || '').trim();
  if (phoneWebhook) {
    try {
      const r = await fetch(phoneWebhook, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(process.env.RECOVERY_PHONE_WEBHOOK_SECRET
            ? { 'X-Recovery-Secret': process.env.RECOVERY_PHONE_WEBHOOK_SECRET }
            : {}),
        },
        body: JSON.stringify({
          storeCode: STORE_PROFILE.code,
          storeName: STORE_PROFILE.name,
          phone: getVerifiedAdminPhone(),
          url: link.url,
          whatsappUrl: link.whatsappUrl,
          expiresAt: link.expiresAt,
        }),
      });
      phoneSent = r.ok;
    } catch {
      phoneSent = false;
    }
  }

  return { dispatched: true, emailSent, phoneSent };
}

export async function confirmStaffPasswordReset(
  token: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string; status?: number; confirmationSent?: boolean }> {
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

  const changedAtIso = new Date(now).toISOString();
  entry.usedAt = changedAtIso;
  store.resets = store.resets.filter((r) => r.tokenHash === th || (r.usedAt && r.expiresAt > now));
  store.passwordHash = hashScrypt(newPassword);
  store.sessionEpoch = (store.sessionEpoch || 1) + 1;
  writeAuthStore(store);

  let confirmationSent = false;
  const verified = getVerifiedAdminEmail();
  if (verified) {
    try {
      const res = await sendInstitutionalEmail({
        to: verified,
        subject: `${STORE_PROFILE.name} (Loja ${STORE_PROFILE.code}) — Palavra-passe alterada`,
        text:
          `${STORE_PROFILE.name} (Loja ${STORE_PROFILE.code})\n\n` +
          `A sua palavra-passe administrativa foi alterada em ${new Date(changedAtIso).toLocaleString('pt-PT')}.\n` +
          `Todas as sessões anteriores foram encerradas automaticamente.\n` +
          `Se não reconhece esta alteração, contacte o suporte: ${getVerifiedAdminPhone()}.`,
        html: buildConfirmationEmailHtml({
          storeName: STORE_PROFILE.name,
          storeSubtitle: STORE_PROFILE.brand,
          storeCode: STORE_PROFILE.code,
          changedAtIso,
          supportPhone: getVerifiedAdminPhone(),
          supportEmail: verified,
        }),
      });
      confirmationSent = res.sent;
    } catch {
      confirmationSent = false;
    }
  }

  return { ok: true, confirmationSent };
}
