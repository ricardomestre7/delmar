import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const standaloneServer = path.resolve('apps/delmar-web/.next/standalone/server.js');
const cliScript = path.resolve('apps/delmar-web/scripts/recovery-admin.mjs');
const initialPassword = 'apenas-testes-delmar-web-2026';
const newPassword = 'nova-senha-pedro-web-3206-2026';
const recoverySecret = 'segredo-recuperacao-delmar-web-32!!';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

async function startNextStandalone(dir) {
  const port = await getFreePort();
  const child = spawn(process.execPath, [standaloneServer], {
    cwd: path.dirname(standaloneServer),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(port),
      HOSTNAME: '127.0.0.1',
      PUBLIC_ORIGIN: `http://127.0.0.1:${port}`,
      ADMIN_PASSWORD: initialPassword,
      ADMIN_RECOVERY_SECRET: recoverySecret,
      DATA_DIR: dir,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let errors = '';
  child.stderr.on('data', (x) => (errors += x));
  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Next standalone terminou (${child.exitCode}): ${errors}`);
    }
    try {
      const r = await fetch(`${base}/api/health`);
      if (r.ok) break;
    } catch {
      // wait
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return {
    base,
    stop: () =>
      new Promise((resolve) => {
        if (child.exitCode !== null || child.killed) return resolve();
        child.once('exit', resolve);
        child.kill('SIGTERM');
      }),
  };
}

test('delmar-web Next.js standalone: recuperação segura, WhatsApp, invalidação de sessões e CLI', async (t) => {
  if (!fs.existsSync(standaloneServer)) {
    t.skip('Next.js standalone ainda não compilado');
    return;
  }

  const dir = await mkdtemp(path.join(os.tmpdir(), 'delmar-web-rec-'));
  let srv = await startNextStandalone(dir);

  const call = async (p, method = 'GET', data, extraHeaders = {}) => {
    const r = await fetch(srv.base + p, {
      method,
      headers: {
        Origin: srv.base,
        ...(data !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...extraHeaders,
      },
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
    const body = await r.json().catch(() => ({}));
    return { r, body };
  };

  try {
    // 1. /painel responds 200 and mounts the client app
    const painelRes = await fetch(srv.base + '/painel');
    assert.equal(painelRes.status, 200);
    const painelHtml = await painelRes.text();
    assert.match(painelHtml, /A verificar acesso|Esqueci-me da palavra-passe/);

    // 2. Login with initial password
    const login1 = await call('/api/internal/auth', 'POST', { password: initialPassword });
    assert.equal(login1.r.status, 200);
    const oldCookie = login1.r.headers.get('set-cookie').split(';')[0];

    const authOk = await call('/api/internal/auth', 'GET', undefined, { Cookie: oldCookie });
    assert.equal(authOk.body.authenticated, true);

    // 3. Authenticated admin generates recovery link (for WhatsApp)
    const rec = await call('/api/internal/auth/recovery', 'POST', {}, { Cookie: oldCookie });
    assert.equal(rec.r.status, 201);
    assert.ok(rec.body.url.includes('/painel?reset='));
    assert.ok(rec.body.whatsappUrl.startsWith('https://wa.me/?text='));

    const token = new URL(rec.body.url).searchParams.get('reset');
    assert.match(token, /^[a-f0-9]{64}$/);

    // 4. Validate token
    const val = await call(`/api/internal/auth/recovery?token=${token}`);
    assert.equal(val.r.status, 200);
    assert.equal(val.body.valid, true);

    // 5. Confirm password reset
    const conf = await call('/api/internal/auth/recovery', 'PUT', { token, password: newPassword });
    assert.equal(conf.r.status, 200);
    assert.equal(conf.body.ok, true);

    // 6. Previous session cookie is immediately invalidated
    const authAfter = await call('/api/internal/auth', 'GET', undefined, { Cookie: oldCookie });
    assert.equal(authAfter.body.authenticated, false);

    // 7. Token is single-use
    const confAgain = await call('/api/internal/auth/recovery', 'PUT', { token, password: newPassword });
    assert.equal(confAgain.r.status, 410);

    // 8. Old password rejected, new password accepted
    assert.equal((await call('/api/internal/auth', 'POST', { password: initialPassword })).r.status, 401);
    assert.equal((await call('/api/internal/auth', 'POST', { password: newPassword })).r.status, 200);

    // 9. New password persists across container/server restart
    await srv.stop();
    srv = await startNextStandalone(dir);
    assert.equal((await call('/api/internal/auth', 'POST', { password: newPassword })).r.status, 200);
    assert.equal((await call('/api/internal/auth', 'POST', { password: initialPassword })).r.status, 401);

    // 10. CLI script in apps/delmar-web/scripts/recovery-admin.mjs generates link & resets password
    await srv.stop();
    const cliOut = execFileSync(
      process.execPath,
      [cliScript, 'link', '--origin', 'https://delmar.exemplo'],
      { env: { ...process.env, DATA_DIR: dir }, encoding: 'utf8' }
    );
    assert.match(cliOut, /https:\/\/delmar\.exemplo\/painel\?reset=[a-f0-9]{64}/);
    assert.match(cliOut, /https:\/\/wa\.me\/\?text=/);
  } finally {
    await srv.stop().catch(() => {});
    await rm(dir, { recursive: true, force: true });
  }
});
