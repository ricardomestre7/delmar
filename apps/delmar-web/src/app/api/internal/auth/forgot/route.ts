import { NextRequest, NextResponse } from 'next/server';
import { requestAutonomousPasswordRecovery } from '@/lib/internal-auth';

const attempts = new Map<string, { n: number; until: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  if (attempts.size > 5000) {
    for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
  }
  let a = attempts.get(ip);
  if (!a || a.until < now) {
    a = { n: 0, until: now + 900000 }; // 15 min
    attempts.set(ip, a);
  }
  return ++a.n <= 5;
}

function getExpectedOrigin(req: NextRequest): string {
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.nextUrl.protocol.replace(':', '');
  const host = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || req.headers.get('host');
  return (process.env.PUBLIC_ORIGIN || (host ? `${proto}://${host}` : req.nextUrl.origin)).replace(/\/$/, '');
}

const GENERIC_MSG =
  'Se o e-mail corresponder à conta administrativa verificada do estabelecimento, enviámos as instruções de recuperação.';

export async function POST(req: NextRequest) {
  try {
    const origin = req.headers.get('origin');
    const expectedOrigin = getExpectedOrigin(req);
    if (origin && origin !== expectedOrigin) {
      return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 });
    }
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || 'local';
    if (!checkRateLimit(ip)) {
      return NextResponse.json({ error: 'Demasiados pedidos. Aguarde alguns minutos.' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const email = String(body.email || '');
    if (email.trim()) {
      await requestAutonomousPasswordRecovery(email, expectedOrigin);
    }

    // Resposta uniforme para impedir enumeração de contas
    return NextResponse.json(
      { ok: true, message: GENERIC_MSG },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json(
      { ok: true, message: GENERIC_MSG },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
