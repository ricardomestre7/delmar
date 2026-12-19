import type { CatalogProduct } from './catalog-data';

export const CANONICAL_CATEGORIES = [
  'Frutas e legumes',
  'Padaria e pastelaria',
  'Mercearia',
  'Leite e laticínios',
  'Charcutaria',
  'Carnes',
  'Peixaria',
  'Congelados',
  'Bebidas',
  'Higiene pessoal',
  'Limpeza e cuidado do lar',
  'Outros produtos',
] as const;

export type CanonicalCategory = (typeof CANONICAL_CATEGORIES)[number];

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
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractProductBrand(product: Pick<CatalogProduct, 'brand' | 'name' | 'isOwnBrand' | 'imageSource'>): string {
  if (product.brand && product.brand.trim()) return product.brand.trim();
  const norm = normalizeText(product.name);
  if (product.isOwnBrand || norm.includes('amanhecer') || normalizeText(product.imageSource).includes('amanhecer')) {
    return 'Amanhecer';
  }
  return 'Delmar Seleção';
}

export function classifyProductCategory(
  product: Pick<CatalogProduct, 'name' | 'category' | 'description'>
): CanonicalCategory {
  const rawCat = normalizeText(product.category);
  const text = normalizeText(`${product.name} ${product.description} ${product.category}`);

  // Corrigir classificações inadequadas primeiro (ex.: detergentes em Mercearia/Bebidas)
  if (/(detergente|lixivia|amaciador|lava tudo|desengordurante|limpa vidros|tira nodoas|esfregao|papel cozinha|guardanapo|saco do lixo|cuidado do lar|limpeza)/.test(text)) {
    return 'Limpeza e cuidado do lar';
  }
  if (/(shampoo|champo|gel de banho|sabonete|pasta de dentes|escova de dentes|desodorizante|papel higienico|fralda|penso|higiene pessoal|creme hidratante)/.test(text)) {
    return 'Higiene pessoal';
  }
  if (/(congelad|gelado|douradinhos|ervilhas ultracongeladas|batata pre frita)/.test(text)) {
    return 'Congelados';
  }
  if (/(bacalhau|peixe|sardinha|dourada|robalo|salmao|camarao|atum fresco|pescada|peixaria)/.test(text)) {
    return 'Peixaria';
  }
  if (/(fiambre|presunto|chourico|salpicao|mortadela|bacon|charcutaria)/.test(text)) {
    return 'Charcutaria';
  }
  if (/(febras|bife|frango|novilho|porco|carne|alheira|salsicha fresca|talho)/.test(text)) {
    return 'Carnes';
  }
  if (/(leite|iogurte|queijo|manteiga|natas|requeijao|laticinio|lacteo|bebida vegetal)/.test(text)) {
    return 'Leite e laticínios';
  }
  if (/(fruta|legume|maca|banana|laranja|pera|tomate|batata|cebola|alface|cenoura|couve|horta)/.test(text)) {
    return 'Frutas e legumes';
  }
  if (/(pao|broa|bolo|pastelaria|croissant|papo seco|regueifa|bolacha maria|tosta)/.test(text)) {
    return 'Padaria e pastelaria';
  }
  if (/(agua|sumo|nectar|refrigerante|cola|cerveja|vinho|cha frio|cafe|bebida)/.test(text)) {
    return 'Bebidas';
  }
  if (/(azeite|arroz|massa|esparguete|farinha|acucar|sal |oleo|conserva|atum em lata|salsicha em lata|cereal|cereais|bolacha|chocolate|compota|mel |vinagre|feijao|grao|mercearia)/.test(text)) {
    return 'Mercearia';
  }

  // Fallback por categoria original (exceto Marca Própria Amanhecer, que é coleção)
  const exact = CANONICAL_CATEGORIES.find((c) => normalizeText(c) === rawCat);
  if (exact) return exact;
  if (rawCat.includes('mercearia')) return 'Mercearia';
  if (rawCat.includes('padaria') || rawCat.includes('pastelaria')) return 'Padaria e pastelaria';
  if (rawCat.includes('fruta') || rawCat.includes('legume')) return 'Frutas e legumes';
  if (rawCat.includes('talho')) return 'Carnes';
  if (rawCat.includes('peixaria')) return 'Peixaria';
  return 'Outros produtos';
}

export function extractQuantitySignature(name: string, unit?: string): string {
  const combined = normalizeText(`${name} ${unit || ''}`);
  const matches = combined.match(/\b\d+(?:[.,]\d+)?\s*(?:kg|g|gr|l|ml|cl|un|unid|pack|cx)\b/g);
  return matches ? matches.sort().join('|') : '';
}

function completenessScore(p: CatalogProduct): number {
  let score = 0;
  if (hasValidProductImage(p.imageUrl)) score += 100;
  if (hasConfirmedPrice(p)) score += 40;
  if (p.ean) score += 20;
  if (p.description && !p.description.includes('Referência em testes')) score += 15;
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
    const brand = normalizeText(extractProductBrand(p));
    const qty = extractQuantitySignature(p.name, p.unit);
    const cleanName = normalizeText(p.name)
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

    // Só oculta automaticamente na montra pública quando não há contradição de preços/variantes
    if (!hasContradiction) {
      for (const dup of sorted.slice(1)) {
        hiddenDuplicateIds.add(dup.id);
      }
    }
  }

  return { groups, hiddenDuplicateIds };
}

export function normalizeCatalogProduct(p: CatalogProduct): CatalogProduct {
  const brand = extractProductBrand(p);
  const category = classifyProductCategory(p);
  const isOwnBrand = Boolean(p.isOwnBrand || brand.toLowerCase() === 'amanhecer');
  return {
    ...p,
    brand,
    category,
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
  const { groups: duplicateGroups } = detectDuplicates(normalized);

  const categoryCounts: Record<string, number> = {};
  for (const p of withValidImage) {
    categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;
  }

  return {
    summary: {
      total: normalized.length,
      withValidImage: withValidImage.length,
      withoutImage: withoutImageItems.length,
      withoutPrice: withoutPrice.length,
      duplicateGroupsCount: duplicateGroups.length,
      categoryCounts,
    },
    withoutImageItems,
    duplicateGroups,
    allItems: normalized,
  };
}
