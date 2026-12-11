import net from 'node:net';
import tls from 'node:tls';

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export function getSmtpConfig(): SmtpConfig | null {
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = process.env.SMTP_PASS || '';
  if (!host || !user || !pass) return null;
  const port = Number(process.env.SMTP_PORT || '587');
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const from = (process.env.SMTP_FROM || user).trim();
  return { host, port, secure, user, pass, from };
}

function encodeHeaderUtf8(str: string): string {
  return `=?UTF-8?B?${Buffer.from(str, 'utf8').toString('base64')}?=`;
}

function dotStuff(str: string): string {
  return str.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');
}

function createLineReader(socket: net.Socket | tls.TLSSocket) {
  let buffer = '';
  const queue: string[] = [];
  let waiter: ((line: string) => void) | null = null;
  let errorWaiter: ((err: Error) => void) | null = null;

  const onData = (chunk: Buffer) => {
    buffer += chunk.toString('utf8');
    let idx: number;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).replace(/\r$/, '');
      buffer = buffer.slice(idx + 1);
      if (waiter) {
        const w = waiter;
        waiter = null;
        errorWaiter = null;
        w(line);
      } else {
        queue.push(line);
      }
    }
  };

  const onError = (err: Error) => {
    if (errorWaiter) {
      const ew = errorWaiter;
      waiter = null;
      errorWaiter = null;
      ew(err);
    }
  };

  socket.on('data', onData);
  socket.on('error', onError);

  const nextLine = () =>
    new Promise<string>((resolve, reject) => {
      if (queue.length > 0) return resolve(queue.shift()!);
      waiter = resolve;
      errorWaiter = reject;
    });

  const readResponse = async (): Promise<{ code: number; lines: string[] }> => {
    const lines: string[] = [];
    while (true) {
      const line = await nextLine();
      lines.push(line);
      if (/^\d{3} /.test(line)) {
        return { code: Number(line.slice(0, 3)), lines };
      }
      if (!/^\d{3}-/.test(line)) {
        throw new Error(`Resposta SMTP inesperada: ${line}`);
      }
    }
  };

  const detach = () => {
    socket.off('data', onData);
    socket.off('error', onError);
  };

  return { readResponse, detach };
}

async function sendCmd(
  socket: net.Socket | tls.TLSSocket,
  reader: ReturnType<typeof createLineReader>,
  cmd: string,
  expectedCodes: number[]
) {
  socket.write(cmd + '\r\n');
  const res = await reader.readResponse();
  if (!expectedCodes.includes(res.code)) {
    throw new Error(`Erro SMTP (${res.code}): ${res.lines.join(' ')}`);
  }
  return res;
}

export async function sendInstitutionalEmail(
  msg: EmailMessage,
  overrideConfig?: SmtpConfig | null
): Promise<{ sent: boolean; reason?: string }> {
  const cfg = overrideConfig ?? getSmtpConfig();
  if (!cfg) {
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  let socket: net.Socket | tls.TLSSocket = cfg.secure
    ? tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host })
    : net.connect({ host: cfg.host, port: cfg.port });

  socket.setTimeout(15000);
  socket.on('timeout', () => socket.destroy(new Error('Timeout SMTP')));

  let reader = createLineReader(socket);
  await new Promise<void>((resolve, reject) => {
    const event = cfg.secure ? 'secureConnect' : 'connect';
    socket.once(event, () => resolve());
    socket.once('error', reject);
  });

  try {
    const greeting = await reader.readResponse();
    if (greeting.code !== 220) throw new Error(`Greeting SMTP inválido: ${greeting.code}`);

    const ehlo = await sendCmd(socket, reader, `EHLO localhost`, [250]);
    const supportsStartTls = ehlo.lines.some((l) => /STARTTLS/i.test(l));

    if (!cfg.secure && supportsStartTls) {
      await sendCmd(socket, reader, 'STARTTLS', [220]);
      reader.detach();
      socket = tls.connect({ socket, servername: cfg.host });
      await new Promise<void>((resolve, reject) => {
        socket.once('secureConnect', () => resolve());
        socket.once('error', reject);
      });
      reader = createLineReader(socket);
      await sendCmd(socket, reader, `EHLO localhost`, [250]);
    }

    const authPlain = Buffer.from(`\0${cfg.user}\0${cfg.pass}`, 'utf8').toString('base64');
    try {
      await sendCmd(socket, reader, `AUTH PLAIN ${authPlain}`, [235]);
    } catch {
      await sendCmd(socket, reader, 'AUTH LOGIN', [334]);
      await sendCmd(socket, reader, Buffer.from(cfg.user, 'utf8').toString('base64'), [334]);
      await sendCmd(socket, reader, Buffer.from(cfg.pass, 'utf8').toString('base64'), [235]);
    }

    const extractAddr = (v: string) => {
      const m = /<([^>]+)>/.exec(v);
      return m ? m[1] : v;
    };

    await sendCmd(socket, reader, `MAIL FROM:<${extractAddr(cfg.from)}>`, [250]);
    await sendCmd(socket, reader, `RCPT TO:<${extractAddr(msg.to)}>`, [250, 251]);
    await sendCmd(socket, reader, 'DATA', [354]);

    const boundary = `----=_Part_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const headers = [
      `From: ${cfg.from}`,
      `To: ${msg.to}`,
      `Subject: ${encodeHeaderUtf8(msg.subject)}`,
      `Date: ${new Date().toUTCString()}`,
      `MIME-Version: 1.0`,
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
    ].join('\r\n');

    const body = [
      headers,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      Buffer.from(msg.text, 'utf8').toString('base64'),
      '',
      `--${boundary}`,
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      Buffer.from(msg.html, 'utf8').toString('base64'),
      '',
      `--${boundary}--`,
    ].join('\r\n');

    await sendCmd(socket, reader, dotStuff(body) + '\r\n.', [250]);
    await sendCmd(socket, reader, 'QUIT', [221]).catch(() => {});
    return { sent: true };
  } finally {
    reader.detach();
    socket.end();
  }
}

export function buildRecoveryEmailHtml(params: {
  storeName: string;
  storeSubtitle: string;
  storeCode: string;
  resetUrl: string;
  ttlMinutes: number;
  supportPhone: string;
  supportEmail: string;
}) {
  const esc = (v: string) =>
    v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] || c);

  return `<!doctype html>
<html lang="pt-PT">
<body style="margin:0;padding:24px;background:#f7f4ee;font-family:Arial,Helvetica,sans-serif;color:#1c1917;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;overflow:hidden;">
    <div style="background:#991b1b;color:#ffffff;padding:22px 28px;">
      <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:.9;">${esc(params.storeSubtitle)} · Loja ${esc(params.storeCode)}</div>
      <h1 style="margin:6px 0 0;font-size:22px;">${esc(params.storeName)}</h1>
    </div>
    <div style="padding:28px;">
      <h2 style="margin:0 0 12px;font-size:18px;color:#1c1917;">Recuperação de palavra-passe administrativa</h2>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#44403c;">
        Recebemos um pedido para redefinir a palavra-passe do painel administrativo da <strong>${esc(params.storeName)} (Loja ${esc(params.storeCode)})</strong>.
      </p>
      <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#44403c;">
        Este link é individual, temporário (válido por <strong>${params.ttlMinutes} minutos</strong>) e de utilização única:
      </p>
      <div style="text-align:center;margin:26px 0;">
        <a href="${esc(params.resetUrl)}" style="display:inline-block;background:#991b1b;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:14px 28px;border-radius:999px;">
          Redefinir palavra-passe
        </a>
      </div>
      <p style="margin:18px 0 6px;font-size:12px;color:#78716c;">Se o botão não funcionar, copie e cole este endereço no navegador:</p>
      <p style="margin:0 0 18px;font-size:12px;word-break:break-all;color:#57534e;">${esc(params.resetUrl)}</p>
      <hr style="border:0;border-top:1px solid #e7e5e4;margin:20px 0;">
      <p style="margin:0;font-size:12px;line-height:1.5;color:#78716c;">
        Se não solicitou esta alteração, pode ignorar este e-mail em segurança.<br>
        Apoio ao estabelecimento: ${esc(params.supportEmail)} · Tel.: ${esc(params.supportPhone)}
      </p>
    </div>
  </div>
</body>
</html>`;
}

export function buildConfirmationEmailHtml(params: {
  storeName: string;
  storeSubtitle: string;
  storeCode: string;
  changedAtIso: string;
  supportPhone: string;
  supportEmail: string;
}) {
  const esc = (v: string) =>
    v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] || c);

  return `<!doctype html>
<html lang="pt-PT">
<body style="margin:0;padding:24px;background:#f7f4ee;font-family:Arial,Helvetica,sans-serif;color:#1c1917;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;overflow:hidden;">
    <div style="background:#0f172a;color:#ffffff;padding:22px 28px;">
      <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:.9;">${esc(params.storeSubtitle)} · Loja ${esc(params.storeCode)}</div>
      <h1 style="margin:6px 0 0;font-size:22px;">${esc(params.storeName)}</h1>
    </div>
    <div style="padding:28px;">
      <h2 style="margin:0 0 12px;font-size:18px;color:#15803d;">Palavra-passe alterada com sucesso</h2>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#44403c;">
        A palavra-passe administrativa da <strong>${esc(params.storeName)} (Loja ${esc(params.storeCode)})</strong> foi redefinida em <strong>${esc(new Date(params.changedAtIso).toLocaleString('pt-PT'))}</strong>.
      </p>
      <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#44403c;">
        Por segurança, todas as sessões anteriores foram encerradas automaticamente.
      </p>
      <hr style="border:0;border-top:1px solid #e7e5e4;margin:20px 0;">
      <p style="margin:0;font-size:12px;line-height:1.5;color:#78716c;">
        Se não reconhece esta alteração, contacte imediatamente o suporte: ${esc(params.supportEmail)} · Tel.: ${esc(params.supportPhone)}
      </p>
    </div>
  </div>
</body>
</html>`;
}
