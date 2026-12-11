import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scrypt as scryptCallback, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scrypt = promisify(scryptCallback);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.resolve(process.env.DATA_DIR || path.join(root, 'data'));
const dbPath = path.join(dataDir, 'delmar.sqlite');

const args = process.argv.slice(2);
const cmd = args[0];
const argVal = (flag) => {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : '';
};

if (!['link', 'reset'].includes(cmd)) {
  console.error('Uso:');
  console.error('  node scripts/recovery-admin.mjs link [--origin https://seu-dominio] [--ttl 30]');
  console.error('  node scripts/recovery-admin.mjs reset --password "<nova-palavra-passe-16+-caracteres>" [--user gestor]');
  process.exit(1);
}

const db = new DatabaseSync(dbPath);
db.exec(`
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS admin_credentials(id INTEGER PRIMARY KEY CHECK(id=1), username TEXT NOT NULL, password_hash TEXT NOT NULL, salt TEXT NOT NULL, updated TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS password_resets(token_hash TEXT PRIMARY KEY, username TEXT NOT NULL, expires INTEGER NOT NULL, used_at TEXT, created TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, expires INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, action TEXT NOT NULL, entity TEXT NOT NULL, created TEXT NOT NULL);
`);

const digest = (v) => createHash('sha256').update(v).digest('hex');
const currentUser = db.prepare('SELECT username FROM admin_credentials WHERE id=1').get()?.username || process.env.ADMIN_USER || 'gestor';

if (cmd === 'link') {
  const baseOrigin = (argVal('--origin') || process.env.PUBLIC_ORIGIN || 'http://localhost:3000').replace(/\/$/, '');
  const ttlMinutes = Math.max(5, Math.min(120, Number(argVal('--ttl') || 30) || 30));
  const now = Date.now();
  const expires = now + ttlMinutes * 60000;
  const token = randomBytes(32).toString('hex');

  db.prepare('DELETE FROM password_resets WHERE expires < ?').run(now);
  db.prepare('INSERT INTO password_resets(token_hash, username, expires, used_at, created) VALUES (?, ?, ?, NULL, ?)')
    .run(digest(token), currentUser, expires, new Date(now).toISOString());
  db.prepare('INSERT INTO audit(action, entity, created) VALUES (?, ?, ?)')
    .run('auth.link_recuperacao_cli', currentUser, new Date(now).toISOString());

  const url = `${baseOrigin}/admin?reset=${token}`;
  const msg = `Casa Delmar (Loja 3206) — Link temporário e de utilização única para redefinir a palavra-passe (válido por ${ttlMinutes} minutos):\n${url}`;
  console.log('\nLink de recuperação (utilização única, válido por ' + ttlMinutes + ' min):');
  console.log(url);
  console.log('\nLink pronto para encaminhar por WhatsApp:');
  console.log(`https://wa.me/?text=${encodeURIComponent(msg)}\n`);
} else if (cmd === 'reset') {
  const newPass = argVal('--password');
  const targetUser = argVal('--user') || currentUser;
  if (!newPass || newPass.length < 16 || newPass.length > 256) {
    console.error('Erro: --password deve ter entre 16 e 256 caracteres.');
    process.exit(1);
  }
  const salt = randomBytes(16);
  const hash = await scrypt(newPass, salt, 64);
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO admin_credentials(id, username, password_hash, salt, updated)
    VALUES(1, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET username=excluded.username, password_hash=excluded.password_hash, salt=excluded.salt, updated=excluded.updated
  `).run(targetUser, hash.toString('hex'), salt.toString('hex'), nowIso);
  db.prepare('DELETE FROM sessions').run();
  db.prepare('DELETE FROM password_resets WHERE used_at IS NULL').run();
  db.prepare('INSERT INTO audit(action, entity, created) VALUES (?, ?, ?)').run('auth.palavra_passe_redefinida_cli', targetUser, nowIso);
  console.log(`Palavra-passe administrativa redefinida com sucesso para o utilizador "${targetUser}". Todas as sessões anteriores foram invalidadas.`);
}

db.close();
