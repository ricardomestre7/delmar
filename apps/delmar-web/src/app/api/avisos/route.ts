import { NextRequest, NextResponse } from 'next/server';
import { sameSecret } from '@/lib/internal-auth';
import { listOrders } from '@/lib/orders-store';
import { getCatalogProducts } from '@/lib/catalog-store';

/**
 * Avisadores de pedidos (pequenos ecrãs ESP32 ligados ao Wi-Fi da loja).
 * Cada aparelho pergunta de 15 em 15 segundos: GET /api/avisos?setor=padaria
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
