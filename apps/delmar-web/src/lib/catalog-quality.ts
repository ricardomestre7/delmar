import type { CatalogProduct } from './catalog-data';
import {
  classifyCommercialProduct,
  H01_CATEGORIES,
  matchesTolerantSearch,
  normalizePlain,
  resolveBrand,
  type H01Category,
} from './classification-v2';

export const CANONICAL_CATEGORIES = H01_CATEGORIES;
export type CanonicalCategory = H01Category;
export { matchesTolerantSearch, classifyCommercialProduct };

const INVALID_IMG_TOKENS = [
  'placeholder',
  'no-image',
  'noimage',
  'sem-imagem',
  'default',
  'blank',
  'empty',
  'missing',
];

export function hasValidProductImage(imageUrl?: string | null): boolean {
  const raw = String(imageUrl || '').trim();
  if (!raw || raw.length < 6) return false;
  const lower = raw.toLowerCase();
  if (INVALID_IMG_TOKENS.some((t) => lower.includes(t))) return false;
  if (raw.startsWith('/images/')) return true;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    return Boolean(u.hostname && u.pathname && u.pathname !== '/');
  } catch {
    return false;
  }
}

export function hasConfirmedPrice(product: Pick<CatalogProduct, 'price' | 'previewOnly'>): boolean {
  if (product.previewOnly) return false;
  return Number.isFinite(product.price) && product.price > 0;
}

export function normalizeText(value?: string | null): string {
  return normalizePlain(value);
}

export function extractProductBrand(
  product: Pick<CatalogProduct, 'brand' | 'name' | 'isOwnBrand' | 'imageSource'>
): string {
  return resolveBrand(product);
}

export function classifyProductCategory(
  product: Pick<CatalogProduct, 'name' | 'category' | 'description' | 'manualCategory' | 'classificationLocked' | 'rawCategories'>
): CanonicalCategory {
  return classifyCommercialProduct(product).category;
}

export function extractQuantitySignature(name: string, unit?: string): string {
  const combined = normalizePlain(`${name} ${unit || ''}`);
  const matches = combined.match(/\b\d+(?:[.,]\d+)?\s*(?:kg|g|gr|l|ml|cl|un|unid|pack|cx)\b/g);
  return matches ? matches.sort().join('|') : '';
}

function completenessScore(p: CatalogProduct): number {
  let score = 0;
  if (hasValidProductImage(p.imageUrl)) score += 100;
  if (hasConfirmedPrice(p)) score += 40;
  if (p.ean) score += 20;
  if (p.description && !p.description.includes('Referência em testes') && !p.description.includes('Referência de catálogo')) score += 15;
  if (p.inStock) score += 10;
  return score;
}

export interface DuplicateGroup {
  key: string;
  reason: string;
  primaryId: string;
  hasContradiction: boolean;
  items: CatalogProduct[];
}

export function detectDuplicates(products: CatalogProduct[]): {
  groups: DuplicateGroup[];
  hiddenDuplicateIds: Set<string>;
} {
  const byReasonKey = new Map<string, { reason: string; items: CatalogProduct[] }>();

  const add = (key: string, reason: string, p: CatalogProduct) => {
    const existing = byReasonKey.get(key);
    if (existing) {
      if (!existing.items.some((x) => x.id === p.id)) existing.items.push(p);
    } else {
      byReasonKey.set(key, { reason, items: [p] });
    }
  };

  for (const p of products) {
    if (p.ean && p.ean.trim()) {
      add(`ean:${p.ean.trim()}`, 'Mesmo código EAN/GTIN', p);
    }
    if (p.sku && p.sku.trim()) {
      add(`sku:${p.sku.trim().toLowerCase()}`, 'Mesma referência/SKU', p);
    }
    const brand = normalizePlain(extractProductBrand(p));
    const qty = extractQuantitySignature(p.name, p.unit);
    const cleanName = normalizePlain(p.name)
      .replace(/\b\d+(?:[.,]\d+)?\s*(?:kg|g|gr|l|ml|cl|un|unid|pack|cx)\b/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleanName.length >= 4) {
      add(`name:${brand}:${cleanName}:${qty}`, 'Mesmo nome normalizado, marca e quantidade', p);
    }
    if (hasValidProductImage(p.imageUrl)) {
      add(`img:${String(p.imageUrl).trim()}`, 'Mesma imagem associada', p);
    }
  }

  const groups: DuplicateGroup[] = [];
  const hiddenDuplicateIds = new Set<string>();
  const seenGroupIds = new Set<string>();

  for (const [key, entry] of byReasonKey.entries()) {
    if (entry.items.length < 2) continue;
    const signature = entry.items.map((x) => x.id).sort().join(',');
    if (seenGroupIds.has(signature)) continue;
    seenGroupIds.add(signature);

    const sorted = [...entry.items].sort((a, b) => completenessScore(b) - completenessScore(a));
    const primary = sorted[0];

    const prices = new Set(sorted.filter(hasConfirmedPrice).map((x) => x.price.toFixed(2)));
    const skus = new Set(sorted.map((x) => x.sku.trim().toLowerCase()).filter(Boolean));
    const qtys = new Set(sorted.map((x) => extractQuantitySignature(x.name, x.unit)).filter(Boolean));
    const hasContradiction = prices.size > 1 || (skus.size > 1 && qtys.size > 1);

    groups.push({
      key,
      reason: entry.reason,
      primaryId: primary.id,
      hasContradiction,
      items: sorted,
    });

    if (!hasContradiction) {
      for (const dup of sorted.slice(1)) {
        hiddenDuplicateIds.add(dup.id);
      }
    }
  }

  return { groups, hiddenDuplicateIds };
}

export function normalizeCatalogProduct(p: CatalogProduct): CatalogProduct {
  const res = classifyCommercialProduct(p);
  const isOwnBrand = Boolean(p.isOwnBrand || res.brand.toLowerCase() === 'amanhecer');
  return {
    ...p,
    brand: res.brand,
    category: res.category,
    subcategory: res.subcategory,
    productType: res.productType,
    attributes: res.attributes,
    confidence: res.confidence,
    confidenceLevel: res.confidenceLevel,
    classificationSource: res.source,
    classificationReason: res.reason,
    isOwnBrand,
  };
}

export function filterPublicCatalog(products: CatalogProduct[]): CatalogProduct[] {
  const normalized = products.map(normalizeCatalogProduct);
  const withValidImages = normalized.filter((p) => hasValidProductImage(p.imageUrl));
  const { hiddenDuplicateIds } = detectDuplicates(withValidImages);
  return withValidImages.filter((p) => !hiddenDuplicateIds.has(p.id));
}

export function auditCatalogInventory(products: CatalogProduct[]) {
  const normalized = products.map(normalizeCatalogProduct);
  const withValidImage = normalized.filter((p) => hasValidProductImage(p.imageUrl));
  const withoutImageItems = normalized.filter((p) => !hasValidProductImage(p.imageUrl));
  const withoutPrice = normalized.filter((p) => !hasConfirmedPrice(p));
  const doubtfulClassificationItems = normalized.filter((p) => p.confidenceLevel === 'duvidosa');
  const { groups: duplicateGroups } = detectDuplicates(normalized);

  const categoryCounts: Record<string, number> = {};
  const subcategoryCounts: Record<string, Record<string, number>> = {};
  let confirmedDelmarCount = 0;
  let referenceValidationCount = 0;

  for (const p of withValidImage) {
    categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;
    const sub = p.subcategory || 'Geral';
    if (!subcategoryCounts[p.category]) subcategoryCounts[p.category] = {};
    subcategoryCounts[p.category][sub] = (subcategoryCounts[p.category][sub] || 0) + 1;
    if (hasConfirmedPrice(p)) confirmedDelmarCount++;
    else referenceValidationCount++;
  }

  const classificationChanges = products
    .map((orig, idx) => {
      const next = normalized[idx];
      return {
        id: orig.id,
        sku: orig.sku,
        name: orig.name,
        previousCategory: orig.category,
        newCategory: next.category,
        subcategory: next.subcategory,
        confidenceLevel: next.confidenceLevel,
        source: next.classificationSource,
        reason: next.classificationReason,
      };
    })
    .filter((c) => normalizePlain(c.previousCategory) !== normalizePlain(c.newCategory));

  return {
    summary: {
      total: normalized.length,
      withValidImage: withValidImage.length,
      withoutImage: withoutImageItems.length,
      withoutPrice: withoutPrice.length,
      doubtfulCount: doubtfulClassificationItems.length,
      duplicateGroupsCount: duplicateGroups.length,
      confirmedDelmarCount,
      referenceValidationCount,
      categoryCounts,
      subcategoryCounts,
    },
    withoutImageItems,
    doubtfulClassificationItems,
    duplicateGroups,
    classificationChanges,
    allItems: normalized,
  };
}
