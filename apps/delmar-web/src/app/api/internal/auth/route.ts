import { NextRequest, NextResponse } from 'next/server';
import {
  hasStaffPasswordConfigured,
  getStaffSession,
  verifyStaffLogin,
  STAFF_COOKIE_NAME,
  createStaffSession,
} from '@/lib/internal-auth';
import { allowRequest, badOrigin, clientIp } from '@/lib/client-ip';

export async function GET() {
  const s = await getStaffSession();
  return NextResponse.json(
    { authenticated: Boolean(s), role: s?.role ?? null, name: s?.name ?? null },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(req: NextRequest) {
  try {
    if (badOrigin(req)) {
      return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 });
    }
    if (!hasStaffPasswordConfigured()) {
      return NextResponse.json(
        { error: 'Defina ADMIN_PASSWORD no Coolify com pelo menos 16 caracteres.' },
        { status: 503 }
      );
    }
    if (!allowRequest('login:' + clientIp(req), 8, 600000)) {
      return NextResponse.json({ error: 'Aguarde antes de tentar novamente.' }, { status: 429 });
    }
    const body = await req.json();
    const password = String(body.password ?? body.pin ?? '');
    const username = String(body.username ?? '');
    const session = verifyStaffLogin(username, password);
    if (!session) {
      return NextResponse.json({ error: 'Utilizador ou senha inválidos.' }, { status: 401 });
    }
    const r = NextResponse.json({ authenticated: true, role: session.role, name: session.name });
    r.cookies.set(STAFF_COOKIE_NAME, createStaffSession(session.role, session.id), {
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
