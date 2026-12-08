import { NextRequest, NextResponse } from 'next/server';
import { getCatalogProducts } from '@/lib/catalog-store';
import { readReferences } from '@/lib/reference-library';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category');
  const query = searchParams.get('q')?.trim().toLowerCase();
  const ownBrand = searchParams.get('ownBrand') === 'true';
  const flyer = searchParams.get('flyer') === 'true';

  const catalog = await getCatalogProducts();
  // Correspondência por EAN: não altera preços, stocks ou dados persistidos.
  const imageByEan = new Map<string, {imageUrl:string; imageSource:string}>();
  try {
    const references = await readReferences();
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

  const items = catalog.filter((p) => {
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
