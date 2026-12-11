import { NextRequest, NextResponse } from 'next/server';
import {
  hasStaffPasswordConfigured,
  verifyStaffPassword,
  isStaffAuthenticated,
  STAFF_COOKIE_NAME,
  createStaffSession,
} from '@/lib/internal-auth';

const attempts = new Map<string, { n: number; until: number }>();

export async function GET() {
  return NextResponse.json(
    { authenticated: await isStaffAuthenticated() },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(req: NextRequest) {
  try {
    const origin = req.headers.get('origin');
    const proto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.nextUrl.protocol.replace(':', '');
    const host = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || req.headers.get('host');
    const expectedOrigin = process.env.PUBLIC_ORIGIN || (host ? `${proto}://${host}` : req.nextUrl.origin);
    if (origin && origin !== expectedOrigin) {
      return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 });
    }
    if (!hasStaffPasswordConfigured()) {
      return NextResponse.json(
        { error: 'Defina ADMIN_PASSWORD no Coolify com pelo menos 16 caracteres.' },
        { status: 503 }
      );
    }
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || 'local';
    if (attempts.size > 10000) {
      for (const [k, v] of attempts) if (v.until < Date.now()) attempts.delete(k);
    }
    let a = attempts.get(ip);
    if (!a || a.until < Date.now()) {
      a = { n: 0, until: Date.now() + 600000 };
      attempts.set(ip, a);
    }
    if (++a.n > 8) {
      return NextResponse.json({ error: 'Aguarde antes de tentar novamente.' }, { status: 429 });
    }
    const body = await req.json();
    const pin = String(body.password ?? body.pin ?? '');
    if (!verifyStaffPassword(pin)) {
      return NextResponse.json({ error: 'Senha inválida.' }, { status: 401 });
    }
    attempts.delete(ip);
    const r = NextResponse.json({ authenticated: true });
    r.cookies.set(STAFF_COOKIE_NAME, createStaffSession(), {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 8 * 3600,
    });
    return r;
  } catch {
    return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 });
  }
}

export async function DELETE() {
  const r = NextResponse.json({ authenticated: false });
  r.cookies.delete(STAFF_COOKIE_NAME);
  return r;
}
