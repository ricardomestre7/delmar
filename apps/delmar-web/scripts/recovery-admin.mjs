import { createHash, randomBytes, scryptSync } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const authFile = path.join(dataDir, 'staff-auth.json');

const args = process.argv.slice(2);
const cmd = args[0];
const argVal = (flag) => {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : '';
};

if (!['link', 'reset'].includes(cmd)) {
  console.error('Uso:');
  console.error('  node scripts/recovery-admin.mjs link [--origin https://seu-dominio] [--ttl 30]');
  console.error('  node scripts/recovery-admin.mjs reset --password "<nova-senha-16+-caracteres>"');
  process.exit(1);
}

function readStore() {
  try {
    const parsed = JSON.parse(fs.readFileSync(authFile, 'utf8'));
    return {
      passwordHash: typeof parsed.passwordHash === 'string' ? parsed.passwordHash : undefined,
      sessionEpoch: typeof parsed.sessionEpoch === 'number' ? parsed.sessionEpoch : 1,
      resets: Array.isArray(parsed.resets) ? parsed.resets : [],
    };
  } catch {
    return { sessionEpoch: 1, resets: [] };
  }
}

function writeStore(store) {
  fs.mkdirSync(path.dirname(authFile), { recursive: true, mode: 0o700 });
  fs.writeFileSync(authFile, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
}

const hashToken = (t) => createHash('sha256').update(t).digest('hex');

if (cmd === 'link') {
  const baseOrigin = (argVal('--origin') || process.env.PUBLIC_ORIGIN || 'http://localhost:3000').replace(/\/$/, '');
  const ttlMinutes = Math.max(5, Math.min(120, Number(argVal('--ttl') || 30) || 30));
  const now = Date.now();
  const expiresAt = now + ttlMinutes * 60000;
  const token = randomBytes(32).toString('hex');

  const store = readStore();
  store.resets = store.resets.filter((r) => r.expiresAt > now && !r.usedAt);
  store.resets.push({
    tokenHash: hashToken(token),
    expiresAt,
    createdAt: new Date(now).toISOString(),
  });
  writeStore(store);

  const url = `${baseOrigin}/painel?reset=${token}`;
  const msg = `Casa Delmar (Loja 3206) — Link temporário e de utilização única para redefinir a senha (válido por ${ttlMinutes} minutos):\n${url}`;
  console.log('\nLink de recuperação (utilização única, válido por ' + ttlMinutes + ' min):');
  console.log(url);
  console.log('\nLink pronto para encaminhar por WhatsApp:');
  console.log(`https://wa.me/?text=${encodeURIComponent(msg)}\n`);
} else if (cmd === 'reset') {
  const newPass = argVal('--password');
  if (!newPass || newPass.length < 16 || newPass.length > 256) {
    console.error('Erro: --password deve ter entre 16 e 256 caracteres.');
    process.exit(1);
  }
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(newPass, salt, 64).toString('hex');
  const store = readStore();
  store.passwordHash = `${salt}:${hash}`;
  store.sessionEpoch = (store.sessionEpoch || 1) + 1;
  store.resets = [];
  writeStore(store);
  console.log('Senha da Loja 3206 redefinida com sucesso. Todas as sessões anteriores foram invalidadas.');
}
