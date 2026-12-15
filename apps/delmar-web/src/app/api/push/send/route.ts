import { NextRequest, NextResponse } from 'next/server';
import { getStaffSession } from '@/lib/internal-auth';
import { pushStats, sendToAll } from '@/lib/push-store';
import { allowRequest, badOrigin } from '@/lib/client-ip';

const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

/** Número de clientes inscritos e últimos envios (qualquer membro da equipa). */
export async function GET() {
  if (!(await getStaffSession())) return reply({ error: 'Acesso reservado.' }, 401);
  return reply(pushStats());
}

/** Envio de promoção/aviso a todos os clientes inscritos: encarregado e moderadoras. */
export async function POST(req: NextRequest) {
  const s = await getStaffSession();
  if (!s || (s.role !== 'encarregado' && s.role !== 'moderador')) return reply({ error: 'Reservado ao encarregado e às moderadoras.' }, 403);
  if (badOrigin(req)) return reply({ error: 'Origem inválida.' }, 403);
  if (!allowRequest('push-send', 1, 30000)) return reply({ error: 'Aguarde 30 segundos entre envios.' }, 429);
  try {
    const d = await req.json();
    const title = typeof d.title === 'string' ? d.title.trim() : '';
    const body = typeof d.body === 'string' ? d.body.trim() : '';
    const url = typeof d.url === 'string' && /^\/[A-Za-z0-9/_?=&.-]{0,200}$/.test(d.url) ? d.url : '/';
    if (title.length < 3 || title.length > 60) return reply({ error: 'O título deve ter entre 3 e 60 caracteres.' }, 400);
    if (body.length < 3 || body.length > 180) return reply({ error: 'A mensagem deve ter entre 3 e 180 caracteres.' }, 400);
    return reply({ sent: await sendToAll({ title, body, url }, { name: s.name, role: s.role }) });
  } catch {
    return reply({ error: 'Não foi possível enviar.' }, 400);
  }
}
