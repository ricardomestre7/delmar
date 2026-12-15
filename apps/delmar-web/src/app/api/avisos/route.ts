import { NextRequest, NextResponse } from 'next/server';
import { listModerators, sameSecret } from '@/lib/internal-auth';
import { markRead, noticesFor } from '@/lib/staff-notices';
import { listOrders } from '@/lib/orders-store';
import { getCatalogProducts } from '@/lib/catalog-store';

/**
 * Avisadores de pedidos (pequenos ecrãs ESP32 ligados ao Wi-Fi da loja).
 * Cada aparelho pergunta de 15 em 15 segundos:
 *   - avisador de setor:        GET /api/avisos?setor=padaria
 *   - avisador da funcionária:  GET /api/avisos?funcionaria=paula  (utilizador da moderadora)
 *     acende quando o encarregado lhe envia um aviso (vermelho se urgente, amarelo se normal)
 *     e também mostra os pedidos novos da loja (verde).
 * com o cabeçalho  Authorization: Bearer <AVISOS_TOKEN>  (definido no Coolify).
 * Resposta curta, sem nomes nem telefones de clientes.
 */
const SETORES: Record<string, { nome: string; palavra: string | null }> = {
  todos: { nome: 'Loja', palavra: null },
  padaria: { nome: 'Padaria', palavra: 'padaria' },
  talho: { nome: 'Talho', palavra: 'talho' },
  peixaria: { nome: 'Peixaria', palavra: 'peixaria' },
  frutas: { nome: 'Frutas e Legumes', palavra: 'frutas' },
  mercearia: { nome: 'Mercearia', palavra: 'mercearia' },
};

export async function GET(req: NextRequest) {
  const token = (process.env.AVISOS_TOKEN || '').trim();
  const sent = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (token.length < 24 || !sent || !sameSecret(sent, token)) {
    return NextResponse.json({ error: 'Avisador não autorizado.' }, { status: 401 });
  }
  const user = (req.nextUrl.searchParams.get('funcionaria') || '').trim().toLowerCase();
  if (user) {
    const mod = listModerators().find((m) => m.username === user && m.active);
    if (!mod) return NextResponse.json({ error: 'Funcionária desconhecida ou suspensa.' }, { status: 404 });
    const porLer = noticesFor({ role: 'moderador', id: mod.id }).filter((n) => !n.readBy.some((r) => r.id === mod.id));
    const pedidos = (await listOrders()).filter((o) => o.status === 'pendente').length;
    const urgente = porLer.some((n) => n.urgent);
    const ultimo = porLer[0];
    return NextResponse.json(
      {
        funcionaria: mod.name,
        avisos: porLer.length,
        urgente,
        pedidos,
        luz: porLer.length ? (urgente ? 'vermelha' : 'amarela') : pedidos ? 'verde' : 'apagada',
        texto: ultimo
          ? `${urgente ? 'URGENTE: ' : 'Aviso: '}${ultimo.text}`.slice(0, 80)
          : pedidos ? `${pedidos} pedido${pedidos > 1 ? 's' : ''} novo${pedidos > 1 ? 's' : ''}` : 'Sem avisos',
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const key = (req.nextUrl.searchParams.get('setor') || 'todos').toLowerCase();
  const setor = SETORES[key];
  if (!setor) return NextResponse.json({ error: 'Setor desconhecido.', setores: Object.keys(SETORES) }, { status: 400 });

  const [orders, catalog] = await Promise.all([listOrders(), getCatalogProducts()]);
  const categoria = new Map(catalog.map((p) => [p.id, p.category.toLowerCase()]));
  const pendentes = orders.filter((o) =>
    o.status === 'pendente' &&
    (!setor.palavra || o.items.some((i) => (categoria.get(i.productId) || '').includes(setor.palavra!)))
  );
  const n = pendentes.length;
  return NextResponse.json(
    {
      setor: setor.nome,
      pendentes: n,
      luz: n > 0 ? 'verde' : 'apagada',
      texto: n === 0 ? 'Sem pedidos novos' : `${n} pedido${n > 1 ? 's' : ''} novo${n > 1 ? 's' : ''} — ${setor.nome}`,
      ultimo: pendentes[0]?.code ?? null,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

/**
 * Botão físico do avisador da funcionária: confirma «Li» em todos os avisos dela.
 * POST /api/avisos?funcionaria=paula  (mesmo cabeçalho Authorization)
 */
export async function POST(req: NextRequest) {
  const token = (process.env.AVISOS_TOKEN || '').trim();
  const sent = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (token.length < 24 || !sent || !sameSecret(sent, token)) {
    return NextResponse.json({ error: 'Avisador não autorizado.' }, { status: 401 });
  }
  const user = (req.nextUrl.searchParams.get('funcionaria') || '').trim().toLowerCase();
  const mod = listModerators().find((m) => m.username === user && m.active);
  if (!mod) return NextResponse.json({ error: 'Funcionária desconhecida ou suspensa.' }, { status: 404 });
  const porLer = noticesFor({ role: 'moderador', id: mod.id }).filter((n) => !n.readBy.some((r) => r.id === mod.id));
  porLer.forEach((n) => markRead(n.id, { id: mod.id, name: mod.name }));
  return NextResponse.json({ ok: true, confirmados: porLer.length, luz: 'apagada' }, { headers: { 'Cache-Control': 'no-store' } });
}
