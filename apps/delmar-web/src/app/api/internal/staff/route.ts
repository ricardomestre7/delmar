import { NextRequest, NextResponse } from 'next/server';
import { createModerator, getSupportPassword, isOwnerAuthenticated, listModerators, MAX_MODERATORS, removeModerator, updateModerator } from '@/lib/internal-auth';
import { badOrigin } from '@/lib/client-ip';

const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

/** Gestão da equipa: apenas o encarregado da loja. */
async function guard(req: NextRequest, write: boolean) {
  if (!(await isOwnerAuthenticated())) return reply({ error: 'Reservado ao encarregado da loja.' }, 403);
  if (write && badOrigin(req)) return reply({ error: 'Origem inválida.' }, 403);
  return null;
}

export async function GET(req: NextRequest) {
  const g = await guard(req, false); if (g) return g;
  return reply({ max: MAX_MODERATORS, moderators: listModerators(), supportAccess: Boolean(getSupportPassword()) });
}

export async function POST(req: NextRequest) {
  const g = await guard(req, true); if (g) return g;
  try {
    const d = await req.json();
    return reply({ moderator: createModerator(d.name, d.username, d.password) }, 201);
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : 'Pedido inválido.' }, 400);
  }
}

export async function PATCH(req: NextRequest) {
  const g = await guard(req, true); if (g) return g;
  try {
    const d = await req.json();
    if (typeof d.id !== 'string') return reply({ error: 'Moderadora inválida.' }, 400);
    const ok = updateModerator(d.id, { active: d.active, password: d.password });
    return ok ? reply({ ok: true }) : reply({ error: 'Moderadora não encontrada.' }, 404);
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : 'Pedido inválido.' }, 400);
  }
}

export async function DELETE(req: NextRequest) {
  const g = await guard(req, true); if (g) return g;
  const id = req.nextUrl.searchParams.get('id') || '';
  return removeModerator(id) ? reply({ ok: true }) : reply({ error: 'Moderadora não encontrada.' }, 404);
}
