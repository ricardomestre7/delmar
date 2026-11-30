import { NextRequest, NextResponse } from 'next/server';
import { isStaffAuthenticated } from '@/lib/internal-auth';
import { getCatalogProducts, importCatalogRows, updateCatalogProduct } from '@/lib/catalog-store';

interface OffProduct {
  code?: string;
  product_name?: string;
  brands?: string;
  quantity?: string;
  image_front_small_url?: string;
  image_front_url?: string;
}

function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.get('host');
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: 'Origem inválida.' }, { status: 403 });
  }
  if (!(await isStaffAuthenticated())) {
    return NextResponse.json({ error: 'Autenticação necessária.' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const mode = body?.mode === 'enrich' ? 'enrich' : 'import_amanhecer';

    if (mode === 'enrich') {
      const catalog = await getCatalogProducts();
      const targets = catalog.filter((p) => p.ean && !p.imageUrl).slice(0, 20);
      let enriched = 0;

      for (const item of targets) {
        const res = await fetch(
          `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(item.ean!)}.json?fields=image_front_small_url,image_front_url`,
          { headers: { 'User-Agent': 'CasaDelMar-Catalog/1.0' }, cache: 'no-store' },
        );
        if (!res.ok) continue;
        const data = (await res.json()) as { product?: OffProduct };
        const img = data?.product?.image_front_small_url || data?.product?.image_front_url;
        if (img && /^https?:\/\//i.test(img)) {
          await updateCatalogProduct({ sku: item.sku, imageUrl: img });
          enriched++;
        }
      }
      return NextResponse.json({ ok: true, mode, checked: targets.length, enriched });
    }

    const searchUrl =
      'https://world.openfoodfacts.org/api/v2/search?brands_tags=amanhecer&countries_tags_en=portugal&page_size=24&fields=code,product_name,brands,quantity,image_front_small_url,image_front_url';
    const res = await fetch(searchUrl, {
      headers: { 'User-Agent': 'CasaDelMar-Catalog/1.0' },
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: 'Open Food Facts indisponível no momento.' },
        { status: 502 },
      );
    }

    const payload = (await res.json()) as { products?: OffProduct[] };
    const existing = await getCatalogProducts();
    const byEan = new Map(existing.filter((p) => p.ean).map((p) => [p.ean!, p]));

    const rows: Array<Record<string, string | number | boolean>> = [];
    for (const p of payload.products || []) {
      const ean = String(p.code || '').trim();
      const name = String(p.product_name || '').trim();
      const img = p.image_front_small_url || p.image_front_url || '';
      if (!ean || !name) continue;
      const prev = byEan.get(ean);
      rows.push({
        sku: prev?.sku || `AMH-${ean.slice(-6)}`,
        ean,
        name: prev?.name || name,
        category: prev?.category || 'Marca Própria Amanhecer',
        price: prev?.price ?? 1.99,
        unit: prev?.unit || p.quantity || 'unid.',
        marca_propria: true,
        promocao: prev?.isFlyerOffer ?? false,
        imageUrl: img,
        descricao: prev?.description || `${name} (${p.brands || 'Amanhecer'}) — ref. EAN ${ean}.`,
        stock: prev?.inStock ?? true,
      });
    }

    if (rows.length === 0) {
      return NextResponse.json({ ok: true, mode, imported: 0, note: 'Sem novas referências encontradas.' });
    }

    const summary = await importCatalogRows(rows);
    return NextResponse.json({ ok: true, mode, summary });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao sincronizar Open Food Facts.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
