import { NextRequest, NextResponse } from 'next/server';
import { isStaffAuthenticated } from '@/lib/internal-auth';
import { bulkAdjustCatalog, updateCatalogProduct } from '@/lib/catalog-store';
import type { ProductCategory } from '@/lib/catalog-data';

function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.get('host');
  } catch {
    return false;
  }
}

export async function PATCH(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 });
  }
  if (!(await isStaffAuthenticated())) {
    return NextResponse.json({ error: 'Autenticação necessária.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    if (body?.mode === 'bulk') {
      const result = await bulkAdjustCatalog({
        category: body.category as 'Todas' | ProductCategory | undefined,
        deltaCents: typeof body.deltaCents === 'number' ? body.deltaCents : undefined,
        percent: typeof body.percent === 'number' ? body.percent : undefined,
      });
      return NextResponse.json({ ok: true, mode: 'bulk', updated: result.updated, count: result.items.length });
    }

    if (!body?.sku) {
      return NextResponse.json({ error: 'Indique o SKU do produto.' }, { status: 400 });
    }

    const item = await updateCatalogProduct({
      sku: String(body.sku),
      price: typeof body.price === 'number' ? body.price : undefined,
      deltaCents: typeof body.deltaCents === 'number' ? body.deltaCents : undefined,
      isFlyerOffer: typeof body.isFlyerOffer === 'boolean' ? body.isFlyerOffer : undefined,
      badge: typeof body.badge === 'string' ? body.badge : undefined,
      inStock: typeof body.inStock === 'boolean' ? body.inStock : undefined,
      imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : undefined,
      ean: typeof body.ean === 'string' ? body.ean : undefined,
    });

    return NextResponse.json({ ok: true, item });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao atualizar produto.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
