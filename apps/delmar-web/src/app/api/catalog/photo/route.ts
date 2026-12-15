import { NextRequest, NextResponse } from 'next/server';
import { staffWithRole } from '@/lib/internal-auth';
import { getCatalogProducts, setCatalogImage } from '@/lib/catalog-store';
import { MAX_PHOTO, removeImage, saveImage } from '@/lib/media-store';
import { badOrigin } from '@/lib/client-ip';

const reply = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
const ROLES = ['encarregado', 'moderador', 'suporte'] as const;

/** Fotografia de um produto: POST /api/catalog/photo?sku=PAD-001 com a imagem no corpo. */
export async function POST(req: NextRequest) {
  if (!(await staffWithRole([...ROLES]))) return reply({ error: 'Acesso reservado à equipa.' }, 401);
  if (badOrigin(req)) return reply({ error: 'Origem inválida.' }, 403);
  const sku = req.nextUrl.searchParams.get('sku') || '';
  const product = (await getCatalogProducts()).find((p) => p.sku === sku);
  if (!product) return reply({ error: 'Produto não encontrado.' }, 404);
  if (Number(req.headers.get('content-length') || 0) > MAX_PHOTO) return reply({ error: 'A fotografia deve ter até 4 MB.' }, 413);
  try {
    const bytes = Buffer.from(await req.arrayBuffer());
    if (bytes.length > MAX_PHOTO) return reply({ error: 'A fotografia deve ter até 4 MB.' }, 413);
    const url = await saveImage(bytes);
    const old = product.imageUrl;
    const updated = await setCatalogImage(sku, url);
    await removeImage(old);
    return reply({ ok: true, product: updated }, 201);
  } catch (e) {
    return reply({ error: e instanceof Error ? e.message : 'Não foi possível guardar a fotografia.' }, 400);
  }
}

/** Retirar a fotografia: DELETE /api/catalog/photo?sku=PAD-001 */
export async function DELETE(req: NextRequest) {
  if (!(await staffWithRole([...ROLES]))) return reply({ error: 'Acesso reservado à equipa.' }, 401);
  if (badOrigin(req)) return reply({ error: 'Origem inválida.' }, 403);
  const sku = req.nextUrl.searchParams.get('sku') || '';
  const product = (await getCatalogProducts()).find((p) => p.sku === sku);
  if (!product) return reply({ error: 'Produto não encontrado.' }, 404);
  await setCatalogImage(sku, null);
  await removeImage(product.imageUrl);
  return reply({ ok: true });
}
