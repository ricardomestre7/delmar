import { NextRequest, NextResponse } from 'next/server';
import { getCatalogProducts } from '@/lib/catalog-store';
import { readReferences, type Reference } from '@/lib/reference-library';
import type { CatalogProduct } from '@/lib/catalog-data';
import { filterPublicCatalog, hasConfirmedPrice, matchesTolerantSearch, normalizeCatalogProduct } from '@/lib/catalog-quality';
import { isStaffAuthenticated } from '@/lib/internal-auth';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category');
  const subcategory = searchParams.get('subcategory');
  const query = searchParams.get('q')?.trim();
  const brand = searchParams.get('brand')?.trim().toLowerCase();
  const ownBrand = searchParams.get('ownBrand') === 'true';
  const flyer = searchParams.get('flyer') === 'true';

  const catalog = await getCatalogProducts();
  let references: Reference[] = [];
  let referenceLibraryStatus: 'ok' | 'unavailable' = 'ok';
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
        /* Ignorar URL inválido */
      }
    }
  } catch {
    /* O catálogo continua disponível sem a biblioteca, mas sinaliza indisponibilidade */
    referenceLibraryStatus = 'unavailable';
  }

  const existingEans = new Set(catalog.map((p) => p.ean).filter(Boolean));
  const preview: CatalogProduct[] =
    searchParams.get('preview') === '1'
      ? references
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
          )
      : [];

  const illustrated = [...catalog, ...preview].map((p) =>
    p.imageUrl || !p.ean || !imageByEan.has(p.ean) ? p : { ...p, ...imageByEan.get(p.ean) }
  );

  const wantAdmin = searchParams.get('admin') === '1' && (await isStaffAuthenticated());
  const baseList = wantAdmin ? illustrated.map(normalizeCatalogProduct) : filterPublicCatalog(illustrated);

  // Exibição pública: apenas produtos com imagem válida e sem duplicidades óbvias
  const publicItems = baseList.filter((p) => {
    if (category && category !== 'Todas' && p.category !== category) return false;
    if (subcategory && subcategory !== 'Todas' && p.subcategory !== subcategory) return false;
    if (ownBrand && !p.isOwnBrand) return false;
    if (flyer && !p.isFlyerOffer) return false;
    if (brand && brand !== 'todas' && (p.brand || '').toLowerCase() !== brand) return false;
    if (query) {
      const hay = `${p.name} ${p.description} ${p.category} ${p.subcategory || ''} ${p.sku} ${p.brand || ''} ${p.ean || ''}`;
      if (!matchesTolerantSearch(hay, query)) return false;
    }
    return true;
  });

  const confirmedCount = publicItems.filter((p) => !p.previewOnly && hasConfirmedPrice(p)).length;
  const referencePreviewCount = publicItems.length - confirmedCount;

  return NextResponse.json({
    count: publicItems.length,
    confirmedCount,
    referencePreviewCount,
    totalReferencesInLibrary: referenceLibraryStatus === 'ok' ? references.length : null,
    referenceLibraryStatus,
    items: publicItems,
  });
}
