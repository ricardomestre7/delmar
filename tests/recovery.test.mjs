import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const initialPassword = randomBytes(16).toString('hex');
const newPassword = randomBytes(16).toString('hex');
const recoverySecret = randomBytes(24).toString('hex');

async function start(dir) {
  const child = spawn(process.execPath, ['server.mjs'], {
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: '0',
      PUBLIC_ORIGIN: '',
      ADMIN_USER: 'gestor',
      ADMIN_PASSWORD: initialPassword,
      ADMIN_RECOVERY_SECRET: recoverySecret,
      DATA_DIR: dir
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let output = '';
  let errors = '';
  child.stderr.on('data', (x) => (errors += x));
  const port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      child.kill();
      reject(Error('Servidor não iniciou: ' + errors));
    }, 10000);
    child.stdout.on('data', (x) => {
      output += x;
      const m = /porta (\d+)/.exec(output);
      if (m) {
        clearTimeout(timeout);
        resolve(m[1]);
      }
    });
    child.on('exit', (code) => {
      clearTimeout(timeout);
      reject(Error('Servidor terminou ' + code + ': ' + errors));
    });
  });
  return {
    base: 'http://127.0.0.1:' + port,
    stop: () => new Promise((resolve) => {
      if (child.exitCode !== null || child.killed) return resolve();
      child.once('exit', resolve);
      child.kill('SIGTERM');
    })
  };
}

test('recuperação segura da palavra-passe, link único WhatsApp e invalidação de sessões', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'delmar-recovery-'));
  let server = await start(dir);

  const call = async (url, method = 'GET', data, extraHeaders = {}) => {
    const r = await fetch(server.base + url, {
      method,
      headers: {
        Origin: server.base,
        ...(data ? { 'Content-Type': 'application/json' } : {}),
        ...extraHeaders
      },
      body: data ? JSON.stringify(data) : undefined
    });
    const body = await r.json().catch(() => ({}));
    return { r, body };
  };

  try {
    // 1. Login page contains "Esqueci-me da palavra-passe"
    const adminHtml = await (await fetch(server.base + '/admin')).text();
    assert.match(adminHtml, /Esqueci-me da palavra-passe/);

    // 2. Login with initial password and create a product to verify preservation
    const login1 = await call('/api/login', 'POST', { username: 'gestor', password: initialPassword });
    assert.equal(login1.r.status, 200);
    const oldCookie = login1.r.headers.get('set-cookie').split(';')[0];

    const createdProd = await call('/api/admin/products', 'POST', {
      name: 'Queijo da Serra Loja 3206',
      category: 'Laticínios',
      priceCents: 890,
      published: true
    }, { Cookie: oldCookie });
    assert.equal(createdProd.r.status, 201);

    // 3. Admin generates recovery link for WhatsApp
    const rec = await call('/api/admin/recovery-link', 'POST', {}, { Cookie: oldCookie });
    assert.equal(rec.r.status, 201);
    assert.ok(rec.body.url.includes('/admin?reset='));
    assert.ok(rec.body.whatsappUrl.startsWith('https://wa.me/?text='));

    const token = new URL(rec.body.url).searchParams.get('reset');
    assert.match(token, /^[a-f0-9]{64}$/);

    // 4. Validate token
    const val = await call('/api/recovery/validate?token=' + token);
    assert.equal(val.r.status, 200);
    assert.equal(val.body.valid, true);
    assert.equal(val.body.username, 'gestor');

    // 5. Reject short password
    const badConfirm = await call('/api/recovery/confirm', 'POST', { token, password: 'curta' });
    assert.equal(badConfirm.r.status, 400);

    // 6. Confirm password reset
    const confirm = await call('/api/recovery/confirm', 'POST', { token, password: newPassword });
    assert.equal(confirm.r.status, 200);
    assert.equal(confirm.body.ok, true);

    // 7. Old session is immediately invalidated
    const dashOld = await call('/api/admin/dashboard', 'GET', undefined, { Cookie: oldCookie });
    assert.equal(dashOld.r.status, 401);

    // 8. Token is single-use (cannot be validated or reused)
    const valAgain = await call('/api/recovery/validate?token=' + token);
    assert.equal(valAgain.r.status, 410);
    const confirmAgain = await call('/api/recovery/confirm', 'POST', { token, password: newPassword });
    assert.equal(confirmAgain.r.status, 410);

    // 9. Old password rejected, new password accepted
    const loginOldPass = await call('/api/login', 'POST', { username: 'gestor', password: initialPassword });
    assert.equal(loginOldPass.r.status, 401);
    const loginNewPass = await call('/api/login', 'POST', { username: 'gestor', password: newPassword });
    assert.equal(loginNewPass.r.status, 200);
    const newCookie = loginNewPass.r.headers.get('set-cookie').split(';')[0];

    // 10. Catalog preserved intact
    const dashNew = await call('/api/admin/dashboard', 'GET', undefined, { Cookie: newCookie });
    assert.equal(dashNew.r.status, 200);
    assert.ok(dashNew.body.products.some((p) => p.name === 'Queijo da Serra Loja 3206'));

    // 11. New password persists across server restart
    await server.stop();
    server = await start(dir);
    const loginAfterRestart = await call('/api/login', 'POST', { username: 'gestor', password: newPassword });
    assert.equal(loginAfterRestart.r.status, 200);

    // 12. Remote recovery generation endpoint requires valid X-Recovery-Secret
    const remoteBad = await call('/api/recovery/generate', 'POST', {}, { 'X-Recovery-Secret': 'errado' });
    assert.equal(remoteBad.r.status, 403);
    const remoteOk = await call('/api/recovery/generate', 'POST', {}, { 'X-Recovery-Secret': recoverySecret });
    assert.equal(remoteOk.r.status, 201);
    assert.ok(remoteOk.body.whatsappUrl.startsWith('https://wa.me/?text='));

    // 13. CLI script generates link & resets password cleanly
    await server.stop();
    const cliOut = execFileSync(process.execPath, ['scripts/recovery-admin.mjs', 'link', '--origin', 'https://delmar.exemplo'], {
      cwd: process.cwd(),
      env: { ...process.env, DATA_DIR: dir },
      encoding: 'utf8'
    });
    assert.match(cliOut, /https:\/\/delmar\.exemplo\/admin\?reset=[a-f0-9]{64}/);
    assert.match(cliOut, /https:\/\/wa\.me\/\?text=/);
  } finally {
    await server.stop().catch(() => {});
    await rm(dir, { recursive: true, force: true });
  }
});
