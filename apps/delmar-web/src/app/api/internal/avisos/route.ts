import { NextRequest, NextResponse } from 'next/server';
import { listModerators, staffWithRole } from '@/lib/internal-auth';
import { createNotice, markRead, noticesFor } from '@/lib/staff-notices';
import { badOrigin } from '@/lib/client-ip';

const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

/** Encarregado vê todos os avisos (com quem leu); cada moderadora vê os seus e os gerais. */
export async function GET() {
  const s = await staffWithRole(['encarregado', 'moderador']);
  if (!s) return reply({ error: 'Acesso restrito à equipa.' }, 401);
  const list = noticesFor(s);
  const unread = s.role === 'moderador' ? list.filter((n) => !n.readBy.some((r) => r.id === s.id)).length : 0;
  return reply({ role: s.role, me: s.id, unread, notices: list.slice(0, 50) });
}

/** Só o encarregado envia: { to: 'todos' | idDaModeradora, text, urgent } */
export async function POST(req: NextRequest) {
  const s = await staffWithRole(['encarregado']);
  if (!s) return reply({ error: 'Só o encarregado envia avisos.' }, 403);
  if (badOrigin(req)) return reply({ error: 'Origem inválida.' }, 403);
  try {
    const d = await req.json();
    let toName = 'Toda a equipa';
    if (d.to !== 'todos') {
      const m = listModerators().find((x) => x.id === d.to && x.active);
      if (!m) return reply({ error: 'Escolha uma funcionária ativa ou «Toda a equipa».' }, 400);
      toName = m.name;
    }
    return reply({ notice: createNotice({ to: d.to, toName, text: String(d.text ?? ''), urgent: d.urgent === true, from: s.name }) }, 201);
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : 'Pedido inválido.' }, 400);
  }
}

/** A moderadora confirma que leu: { id } */
export async function PATCH(req: NextRequest) {
  const s = await staffWithRole(['moderador']);
  if (!s) return reply({ error: 'Só as moderadoras confirmam leitura.' }, 403);
  if (badOrigin(req)) return reply({ error: 'Origem inválida.' }, 403);
  try {
    const d = await req.json();
    return markRead(String(d.id ?? ''), { id: s.id, name: s.name }) ? reply({ ok: true }) : reply({ error: 'Aviso não encontrado.' }, 404);
  } catch {
    return reply({ error: 'Pedido inválido.' }, 400);
  }
}
