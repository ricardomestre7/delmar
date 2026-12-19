import { NextRequest, NextResponse } from 'next/server';
import { getCatalogProducts, updateCatalogProduct } from '@/lib/catalog-store';
import { readReferences, type Reference } from '@/lib/reference-library';
import type { CatalogProduct } from '@/lib/catalog-data';
import { auditCatalogInventory, normalizeCatalogProduct } from '@/lib/catalog-quality';
import { isStaffAuthenticated } from '@/lib/internal-auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isStaffAuthenticated())) {
    return NextResponse.json({ error: 'Acesso restrito à equipa.' }, { status: 401 });
  }

  const catalog = await getCatalogProducts();
  let references: Reference[] = [];
  const imageByEan = new Map<string, { imageUrl: string; imageSource: string }>();
  try {
    references = await readReferences();
    for (const ref of references) {
      if (!ref.imageUrl || !ref.imageLicense?.includes('CC BY-SA')) continue;
      try {
        const url = new URL(ref.imageUrl);
        if (url.protocol === 'https:' && url.hostname === 'images.openfoodfacts.org') {
          imageByEan.set(ref.ean, { imageUrl: url.href, imageSource: ref.source });
        }
      } catch {
        /* ignore */
      }
    }
  } catch {
    /* ignore */
  }

  const existingEans = new Set(catalog.map((p) => p.ean).filter(Boolean));
  const preview: CatalogProduct[] = references
    .filter((ref) => !existingEans.has(ref.ean))
    .map((ref) =>
      normalizeCatalogProduct({
        id: 'preview-' + ref.ean,
        sku: 'REF-' + ref.ean,
        ean: ref.ean,
        brand: ref.brand || 'Amanhecer',
        name: ref.name,
        category: (ref.categories?.[0] || 'Mercearia') as CatalogProduct['category'],
        rawCategories: ref.categories,
        price: 0,
        unit: ref.quantity || 'unid.',
        description: 'Referência de catálogo. Preço e disponibilidade por confirmar na loja.',
        isOwnBrand: true,
        isFlyerOffer: false,
        inStock: false,
        previewOnly: true,
        ...(imageByEan.get(ref.ean) || {}),
      })
    );

  const combined = [...catalog, ...preview].map((p) =>
    p.imageUrl || !p.ean || !imageByEan.has(p.ean) ? p : { ...p, ...imageByEan.get(p.ean) }
  );

  return NextResponse.json(auditCatalogInventory(combined));
}

export async function PATCH(req: NextRequest) {
  if (!(await isStaffAuthenticated())) {
    return NextResponse.json({ error: 'Acesso restrito à equipa.' }, { status: 401 });
  }
  try {
    const body = (await req.json()) as {
      id?: string;
      sku?: string;
      imageUrl?: string;
      price?: number;
      category?: string;
      manualCategory?: string;
      manualSubcategory?: string;
      classificationLocked?: boolean;
      brand?: string;
      inStock?: boolean;
    };
    if (!body.id) {
      return NextResponse.json({ error: 'ID do produto obrigatório.' }, { status: 400 });
    }
    const updated = await updateCatalogProduct(body.id, {
      imageUrl: body.imageUrl,
      price: body.price,
      category: body.category as CatalogProduct['category'] | undefined,
      manualCategory: body.manualCategory,
      manualSubcategory: body.manualSubcategory,
      classificationLocked: body.classificationLocked,
      brand: body.brand,
      inStock: body.inStock,
    }, body.sku);
    return NextResponse.json({ product: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao atualizar produto.' },
      { status: 400 }
    );
  }
}
