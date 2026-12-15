import { NextRequest, NextResponse } from 'next/server';
import {staffWithRole} from '@/lib/internal-auth';
import { badOrigin } from '@/lib/client-ip';

const SETORES = ['Balcão / Caixa', 'Padaria / Frescos', 'Talho / Charcutaria', 'Armazém / Reposição'];
import {
  InternalChannel,
  listInternalMessages,
  postInternalMessage,
} from '@/lib/internal-chat-store';

export async function GET(req: NextRequest) {
  if (!(await staffWithRole(['encarregado','moderador']))) {
    return NextResponse.json({ error: 'Acesso restrito à equipa.' }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const channel = (searchParams.get('channel') as InternalChannel | null) ?? undefined;
  const messages = await listInternalMessages(channel);
  return NextResponse.json({ messages });
}

export async function POST(req: NextRequest) {
  const session = await staffWithRole(['encarregado','moderador']);
  if (!session) {
    return NextResponse.json({ error: 'Acesso restrito à equipa.' }, { status: 401 });
  }
  if (badOrigin(req)) return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 });
  try {
    const body = await req.json();
    const text = typeof body.text === 'string' ? body.text : '';
    if (text.length > 2000) throw new Error('Mensagem demasiado longa (máximo 2000 caracteres).');
    // O nome e o papel vêm da sessão: ninguém escreve em nome de outra pessoa.
    const setor = SETORES.includes(body.senderRole) ? ` · ${body.senderRole}` : '';
    const message = await postInternalMessage({
      channel: body.channel,
      senderName: session.name,
      senderRole: (session.role === 'encarregado' ? 'Encarregado' : 'Moderadora') + setor,
      text,
    });
    return NextResponse.json({ message }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao enviar mensagem.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
