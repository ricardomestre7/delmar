import { NextRequest, NextResponse } from 'next/server';
import { addSubscription, removeSubscription, validSubscription } from '@/lib/push-store';
import { allowRequest, badOrigin, clientIp } from '@/lib/client-ip';

/** Clientes ativam/desativam as notificações de promoções. Sem login, sem dados pessoais. */
export async function POST(req: NextRequest) {
  if (badOrigin(req)) return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 });
  if (!allowRequest('push-sub:' + clientIp(req), 20, 600000)) return NextResponse.json({ error: 'Demasiados pedidos.' }, { status: 429 });
  try {
    const raw = await req.text();
    if (raw.length > 4096) return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 });
    const sub = validSubscription(JSON.parse(raw));
    if (!sub) return NextResponse.json({ error: 'Inscrição inválida.' }, { status: 400 });
    await addSubscription(sub);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Pedido inválido.' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  if (badOrigin(req)) return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 });
  try {
    const d = await req.json();
    if (typeof d.endpoint !== 'string' || d.endpoint.length > 1000) return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 });
    await removeSubscription(d.endpoint);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Pedido inválido.' }, { status: 400 });
  }
}
