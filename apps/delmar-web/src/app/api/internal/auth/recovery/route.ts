import { NextRequest, NextResponse } from 'next/server';
import {
  confirmStaffPasswordReset,
  createStaffRecoveryLink,
  isStaffAuthenticated,
  sameSecret,
  STAFF_COOKIE_NAME,
  validateStaffRecoveryToken,
} from '@/lib/internal-auth';

const attempts = new Map<string, { n: number; until: number }>();

function checkRateLimit(key: string, max: number): boolean {
  const now = Date.now();
  if (attempts.size > 5000) {
    for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
  }
  let a = attempts.get(key);
  if (!a || a.until < now) {
    a = { n: 0, until: now + 900000 };
    attempts.set(key, a);
  }
  return ++a.n <= max;
}

function getExpectedOrigin(req: NextRequest): string {
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.nextUrl.protocol.replace(':', '');
  const host = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || req.headers.get('host');
  return (process.env.PUBLIC_ORIGIN || (host ? `${proto}://${host}` : req.nextUrl.origin)).replace(/\/$/, '');
}

export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || 'local';
  if (!checkRateLimit(`val:${ip}`, 20)) {
    return NextResponse.json({ error: 'Demasiadas tentativas. Tente mais tarde.' }, { status: 429 });
  }
  const token = req.nextUrl.searchParams.get('token') || '';
  const result = validateStaffRecoveryToken(token);
  if (!result.valid) {
    return NextResponse.json({ valid: false, error: result.error }, { status: 410 });
  }
  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || 'local';
  if (!checkRateLimit(`gen:${ip}`, 10)) {
    return NextResponse.json({ error: 'Demasiadas tentativas. Tente mais tarde.' }, { status: 429 });
  }

  const recoverySecret = (process.env.ADMIN_RECOVERY_SECRET || '').trim();
  const hdrSecret = req.headers.get('x-recovery-secret') || '';
  const bySecret = recoverySecret.length >= 32 && hdrSecret.length > 0 && sameSecret(hdrSecret, recoverySecret);
  const bySession = await isStaffAuthenticated();

  if (!bySecret && !bySession) {
    return NextResponse.json({ error: 'Acesso administrativo obrigatório.' }, { status: 401 });
  }
  if (bySession && !bySecret) {
    const origin = req.headers.get('origin');
    const expectedOrigin = getExpectedOrigin(req);
    if (origin && origin !== expectedOrigin) {
      return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 });
    }
  }

  const data = createStaffRecoveryLink(getExpectedOrigin(req), 30);
  return NextResponse.json(data, { status: 201, headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(req: NextRequest) {
  try {
    const origin = req.headers.get('origin');
    const expectedOrigin = getExpectedOrigin(req);
    if (origin && origin !== expectedOrigin) {
      return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 });
    }
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || 'local';
    if (!checkRateLimit(`conf:${ip}`, 10)) {
      return NextResponse.json({ error: 'Demasiadas tentativas. Tente mais tarde.' }, { status: 429 });
    }

    const body = await req.json();
    const token = String(body.token || '');
    const password = String(body.password || '');
    const result = await confirmStaffPasswordReset(token, password);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status || 400 });
    }
    const res = NextResponse.json(
      { ok: true, confirmationSent: Boolean(result.confirmationSent) },
      { headers: { 'Cache-Control': 'no-store' } }
    );
    res.cookies.delete(STAFF_COOKIE_NAME);
    return res;
  } catch {
    return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 });
  }
}
