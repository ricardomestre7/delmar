import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const standaloneServer = path.resolve('apps/delmar-web/.next/standalone/server.js');
const cliScript = path.resolve('apps/delmar-web/scripts/recovery-admin.mjs');
const initialPassword = randomBytes(16).toString('hex');
const newPassword = randomBytes(16).toString('hex');
const smtpPass = randomBytes(12).toString('hex');
const verifiedEmail = 'supermercadodelmar.3206@amanhecer.pt';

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

function startMockSmtp() {
  const received = [];
  const server = net.createServer((socket) => {
    let stage = 'cmd';
    let mailData = '';
    let toAddr = '';
    socket.write('220 localhost ESMTP Mock\r\n');
    let buf = '';
    socket.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      while (true) {
        const idx = buf.indexOf('\r\n');
        if (idx < 0) break;
        const line = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        if (stage === 'data') {
          if (line === '.') {
            stage = 'cmd';
            received.push({ to: toAddr, raw: mailData });
            mailData = '';
            socket.write('250 OK queued\r\n');
          } else {
            mailData += line.replace(/^\.\./, '.') + '\r\n';
          }
          continue;
        }
        const upper = line.toUpperCase();
        if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
          socket.write('250-localhost\r\n250 AUTH PLAIN LOGIN\r\n');
        } else if (upper.startsWith('AUTH PLAIN')) {
          socket.write('235 Authentication successful\r\n');
        } else if (upper.startsWith('MAIL FROM')) {
          socket.write('250 OK\r\n');
        } else if (upper.startsWith('RCPT TO')) {
          toAddr = line.slice(8).replace(/[<>]/g, '').trim();
          socket.write('250 OK\r\n');
        } else if (upper === 'DATA') {
          stage = 'data';
          socket.write('354 Start mail input\r\n');
        } else if (upper === 'QUIT') {
          socket.write('221 Bye\r\n');
          socket.end();
        } else {
          socket.write('250 OK\r\n');
        }
      }
    });
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        port,
        received,
        close: () => new Promise((r) => server.close(() => r())),
      });
    });
  });
}

async function startNextStandalone(dir, smtpPort) {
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
      ADMIN_EMAIL: verifiedEmail,
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: String(smtpPort),
      SMTP_SECURE: 'false',
      SMTP_USER: 'no-reply@delmar.pt',
      SMTP_PASS: smtpPass,
      SMTP_FROM: 'Supermercado Casa Del Mar <no-reply@delmar.pt>',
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

test('delmar-web Next.js standalone: recuperação autónoma por SMTP, anti-enumeração, confirmação, WhatsApp e sessões', async (t) => {
  if (!fs.existsSync(standaloneServer)) {
    t.skip('Next.js standalone ainda não compilado');
    return;
  }

  const dir = await mkdtemp(path.join(os.tmpdir(), 'delmar-web-rec-'));
  const smtp = await startMockSmtp();
  let srv = await startNextStandalone(dir, smtp.port);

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
    // 1. /painel responds 200
    const painelRes = await fetch(srv.base + '/painel');
    assert.equal(painelRes.status, 200);

    // 2. Login with initial password
    const login1 = await call('/api/internal/auth', 'POST', { password: initialPassword });
    assert.equal(login1.r.status, 200);
    const oldCookie = login1.r.headers.get('set-cookie').split(';')[0];

    // 3. Anti-enumeration: unknown email returns identical 200 and sends NO email
    const forgotUnknown = await call('/api/internal/auth/forgot', 'POST', { email: 'desconhecido@exemplo.pt' });
    assert.equal(forgotUnknown.r.status, 200);
    assert.equal(smtp.received.length, 0);

    // 4. Verified email sends branded recovery email via institutional SMTP
    const forgotOk = await call('/api/internal/auth/forgot', 'POST', { email: verifiedEmail });
    assert.equal(forgotOk.r.status, 200);
    assert.equal(forgotOk.body.message, forgotUnknown.body.message);
    assert.equal(smtp.received.length, 1);
    assert.equal(smtp.received[0].to, verifiedEmail);

    // Decode base64 parts from raw email to verify branded content & token link
    const rawMail = smtp.received[0].raw;
    const b64Matches = [...rawMail.matchAll(/Content-Transfer-Encoding: base64\r\n\r\n([A-Za-z0-9+/=\r\n]+)/g)];
    const decodedEmail = b64Matches.map((m) => Buffer.from(m[1].replace(/\s+/g, ''), 'base64').toString('utf8')).join('\n');
    assert.match(decodedEmail, /Supermercado Casa Del Mar/);
    assert.match(decodedEmail, /Loja 3206/);
    assert.match(decodedEmail, /Redefinir palavra-passe/);
    const tokenMatch = /\/painel\?reset=([a-f0-9]{64})/.exec(decodedEmail);
    assert.ok(tokenMatch, 'Link de recuperação presente no e-mail');
    const token = tokenMatch[1];

    // 5. Validate token
    const val = await call(`/api/internal/auth/recovery?token=${token}`);
    assert.equal(val.r.status, 200);
    assert.equal(val.body.valid, true);

    // 6. Confirm password reset -> invalidates old session & sends confirmation email
    const conf = await call('/api/internal/auth/recovery', 'PUT', { token, password: newPassword });
    assert.equal(conf.r.status, 200);
    assert.equal(conf.body.ok, true);
    assert.equal(conf.body.confirmationSent, true);
    assert.equal(smtp.received.length, 2);

    const confMail = smtp.received[1].raw;
    const confMatches = [...confMail.matchAll(/Content-Transfer-Encoding: base64\r\n\r\n([A-Za-z0-9+/=\r\n]+)/g)];
    const decodedConf = confMatches.map((m) => Buffer.from(m[1].replace(/\s+/g, ''), 'base64').toString('utf8')).join('\n');
    assert.match(decodedConf, /Palavra-passe alterada com sucesso/);

    // 7. Previous session cookie is immediately invalidated
    const authAfter = await call('/api/internal/auth', 'GET', undefined, { Cookie: oldCookie });
    assert.equal(authAfter.body.authenticated, false);

    // 8. Token is single-use
    const confAgain = await call('/api/internal/auth/recovery', 'PUT', { token, password: newPassword });
    assert.equal(confAgain.r.status, 410);

    // 9. Old password rejected, new password accepted & persists across restart
    assert.equal((await call('/api/internal/auth', 'POST', { password: initialPassword })).r.status, 401);
    assert.equal((await call('/api/internal/auth', 'POST', { password: newPassword })).r.status, 200);

    await srv.stop();
    srv = await startNextStandalone(dir, smtp.port);
    assert.equal((await call('/api/internal/auth', 'POST', { password: newPassword })).r.status, 200);

    // 10. CLI script still works as fallback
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
    await smtp.close().catch(() => {});
    await rm(dir, { recursive: true, force: true });
  }
});
