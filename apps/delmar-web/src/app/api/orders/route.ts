import { NextRequest, NextResponse } from 'next/server';
import {staffWithRole} from '@/lib/internal-auth';
import { createOrder, findOrderByCode, listOrders } from '@/lib/orders-store';
import { allowRequest, badOrigin, clientIp } from '@/lib/client-ip';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get('code');

  if (code) {
    if (!allowRequest('track:' + clientIp(req), 30, 600000)) {
      return NextResponse.json({ error: 'Demasiadas consultas. Aguarde alguns minutos.' }, { status: 429 });
    }
    const order = await findOrderByCode(code);
    if (!order) {
      return NextResponse.json({ error: 'Encomenda não encontrada.' }, { status: 404 });
    }
    return NextResponse.json({ order: {code:order.code,status:order.status,pickupWindow:order.pickupWindow,total:order.total} }, {headers:{'Cache-Control':'no-store'}});
  }

  if(!(await staffWithRole(['encarregado','moderador'])))return NextResponse.json({error:'Autenticação necessária.'},{status:401});
  const orders = await listOrders();
  return NextResponse.json({ count: orders.length, orders },{headers:{'Cache-Control':'no-store'}});
}

export async function POST(req: NextRequest) {
  if (badOrigin(req)) {
    return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 });
  }
  if (Number(req.headers.get('content-length') || 0) > 64 * 1024) {
    return NextResponse.json({ error: 'Encomenda demasiado grande.' }, { status: 413 });
  }
  if (!allowRequest('order:' + clientIp(req), 5, 600000)) {
    return NextResponse.json({ error: 'Aguarde alguns minutos antes de enviar outra encomenda.' }, { status: 429 });
  }
  try {
    const raw = await req.text();
    if (raw.length > 64 * 1024) {
      return NextResponse.json({ error: 'Encomenda demasiado grande.' }, { status: 413 });
    }
    const order = await createOrder(JSON.parse(raw));
    return NextResponse.json({ order }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao registar encomenda.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}


