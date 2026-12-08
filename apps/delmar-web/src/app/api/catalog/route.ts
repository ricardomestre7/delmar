import { NextRequest, NextResponse } from 'next/server';
import { getCatalogProducts } from '@/lib/catalog-store';
import { readReferences, type Reference } from '@/lib/reference-library';
import { readHiddenReferences } from '@/lib/reference-visibility';
import type { CatalogProduct } from '@/lib/catalog-data';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category');
  const query = searchParams.get('q')?.trim().toLowerCase();
  const ownBrand = searchParams.get('ownBrand') === 'true';
  const flyer = searchParams.get('flyer') === 'true';

  const catalog = await getCatalogProducts();
  let references: Reference[] = [];
  // Correspondência por EAN: não altera preços, stocks ou dados persistidos.
  const imageByEan = new Map<string, {imageUrl:string; imageSource:string}>();
  try {
    references = await readReferences();
    for (const ref of references) {
      if (!ref.imageUrl || !ref.imageLicense?.includes('CC BY-SA')) continue;
      try {
        const url = new URL(ref.imageUrl);
        if (url.protocol === 'https:' && url.hostname === 'images.openfoodfacts.org') {
          imageByEan.set(ref.ean, {imageUrl:url.href, imageSource:ref.source});
        }
      } catch { /* Ignorar URL inválido */ }
    }
  } catch { /* O catálogo continua disponível sem a biblioteca */ }

  // A montra de testes inclui referências ainda não aprovadas, sem preço
  // e sem possibilidade de encomenda. Não altera catalog.json.
  const existingEans = new Set(catalog.map(p => p.ean).filter(Boolean));
  const hiddenEans = new Set(await readHiddenReferences());
  const preview: CatalogProduct[] = searchParams.get('preview') === '1'
    ? references.filter(ref => !existingEans.has(ref.ean) && !hiddenEans.has(ref.ean)).map(ref => ({
        id: 'preview-' + ref.ean,
        sku: 'REF-' + ref.ean,
        ean: ref.ean,
        name: ref.name,
        category: 'Marca Própria Amanhecer',
        price: 0,
        unit: ref.quantity || 'unid.',
        description: 'Referência em testes. Preço e disponibilidade por confirmar.',
        isOwnBrand: true,
        isFlyerOffer: false,
        inStock: false,
        previewOnly: true,
        ...(imageByEan.get(ref.ean) || {}),
      }))
    : [];
  const items = [...catalog, ...preview].filter((p) => {
    if (category && category !== 'Todas' && p.category !== category) return false;
    if (ownBrand && !p.isOwnBrand) return false;
    if (flyer && !p.isFlyerOffer) return false;
    if (query) {
      const hay = `${p.name} ${p.description} ${p.category} ${p.sku}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const illustrated = items.map(p => p.imageUrl || !p.ean || !imageByEan.has(p.ean) ? p : {...p, ...imageByEan.get(p.ean)});
  return NextResponse.json({ count: illustrated.length, items: illustrated });
}
