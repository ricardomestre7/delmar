/**
 * Motor de Classificação Comercial V2 (modular e reutilizável para Minha Rede Market).
 * - Taxonomia hierárquica: categoria -> subcategoria -> tipo de produto -> marca -> atributos.
 * - Precedência e exclusões por natureza do produto (não apenas palavras-chave isoladas).
 * - Preserva classificações manuais (classificationLocked / manualCategory).
 * - Níveis de confiança ('alta' | 'media' | 'duvidosa') para fila administrativa.
 */

export const H01_CATEGORIES = [
  'Frutas e legumes',
  'Padaria',
  'Mercearia',
  'Laticínios',
  'Talho',
  'Peixaria',
  'Congelados',
  'Refeições preparadas',
  'Charcutaria',
  'Bebidas',
  'Higiene pessoal',
  'Limpeza do lar',
  'Refrigerados',
  'Doces e snacks',
  'Outros produtos',
] as const;

export type H01Category = (typeof H01_CATEGORIES)[number];
export type ConfidenceLevel = 'alta' | 'media' | 'duvidosa';

export interface ClassificationResult {
  category: H01Category;
  subcategory: string;
  productType: string;
  brand: string;
  attributes: string[];
  confidence: number;
  confidenceLevel: ConfidenceLevel;
  source: 'manual' | 'regra_composta' | 'metadados' | 'fallback';
  reason: string;
}

export interface ClassifiableInput {
  id?: string;
  sku?: string;
  ean?: string;
  name: string;
  description?: string;
  category?: string;
  subcategory?: string;
  brand?: string;
  unit?: string;
  isOwnBrand?: boolean;
  imageSource?: string;
  rawCategories?: string[];
  manualCategory?: string;
  manualSubcategory?: string;
  classificationLocked?: boolean;
}

export function normalizePlain(value?: string | null): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Pesquisa tolerante a acentos, plurais e variações de nomenclatura em português. */
export function normalizeSearchTokens(value?: string | null): string[] {
  const plain = normalizePlain(value);
  if (!plain) return [];
  return plain.split(' ').map((w) => {
    if (w.length < 4) return w;
    if (w.endsWith('oes')) return w.slice(0, -3) + 'ao';
    if (w.endsWith('aes')) return w.slice(0, -3) + 'ao';
    if (w.endsWith('ais')) return w.slice(0, -3) + 'al';
    if (w.endsWith('eis')) return w.slice(0, -3) + 'el';
    if (w.endsWith('es') && w.length > 4) return w.slice(0, -1);
    if (w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
    return w;
  });
}

export function matchesTolerantSearch(haystack: string, query: string): boolean {
  const qTokens = normalizeSearchTokens(query);
  if (qTokens.length === 0) return true;
  const hPlain = normalizePlain(haystack);
  const hTokens = new Set(normalizeSearchTokens(haystack));
  return qTokens.every((qt) => hTokens.has(qt) || hPlain.includes(qt));
}

export function resolveBrand(input: Pick<ClassifiableInput, 'brand' | 'name' | 'isOwnBrand' | 'imageSource'>): string {
  if (input.brand && input.brand.trim()) return input.brand.trim();
  const n = normalizePlain(`${input.name} ${input.imageSource || ''}`);
  if (input.isOwnBrand || n.includes('amanhecer')) return 'Amanhecer';
  return 'Delmar Seleção';
}

export function extractAttributes(input: Pick<ClassifiableInput, 'name' | 'description' | 'unit' | 'isOwnBrand'>): string[] {
  const t = normalizePlain(`${input.name} ${input.description || ''} ${input.unit || ''}`);
  const attrs: string[] = [];
  if (input.isOwnBrand || t.includes('amanhecer')) attrs.push('Marca Própria');
  if (/\b(sem lactose|zero lactose)\b/.test(t)) attrs.push('Sem lactose');
  if (/\b(sem acucar|zero acucar)\b/.test(t)) attrs.push('Sem açúcar');
  if (/\b(biologic|bio |organico)\b/.test(t)) attrs.push('Biológico');
  if (/\b(vegetal|vegano|vegan)\b/.test(t)) attrs.push('Base vegetal');
  if (/\b(regional|ovar|nacional|portugal)\b/.test(t)) attrs.push('Origem / Regional');
  if (/\b(congelad|ultracongelad)\b/.test(t)) attrs.push('Congelado');
  return attrs;
}

type CompoundRule = {
  test: (text: string, meta: string) => boolean;
  category: H01Category;
  subcategory: string;
  productType: string;
  confidence: number;
  reason: string;
};

/**
 * Regras ordenadas por precedência e exclusão.
 * Expressões compostas vêm SEMPRE antes de termos genéricos (ex.: "manteiga de amendoim" antes de "manteiga").
 */
const COMPOUND_RULES: CompoundRule[] = [
  // 1. EXCLUSÕES DE LATICÍNIOS (casos críticos H01)
  {
    test: (t, m) => /\bpizza\b/.test(t) && /\b(congelad\w*|ultracongelad\w*|frozen)\b/.test(`${t} ${m}`),
    category: 'Congelados',
    subcategory: 'Pizzas e salgados congelados',
    productType: 'Pizza congelada',
    confidence: 0.96,
    reason: 'Regra de exclusão: pizza congelada pertence a Congelados, não a Laticínios',
  },
  {
    test: (t) => /\bpizza\b/.test(t),
    category: 'Refeições preparadas',
    subcategory: 'Pizzas refrigeradas',
    productType: 'Pizza pronta',
    confidence: 0.94,
    reason: 'Regra de exclusão: pizza (mesmo com queijo) pertence a Refeições preparadas, não a Laticínios',
  },
  {
    test: (t) => /\b(manteiga de amendoim|creme de amendoim|pasta de amendoim|manteiga de amendoa|manteiga de caju|creme de avela)\b/.test(t),
    category: 'Mercearia',
    subcategory: 'Cremes para barrar e doces de fruta',
    productType: 'Creme de frutos secos',
    confidence: 0.97,
    reason: 'Regra de exclusão: manteiga/creme de frutos secos pertence a Mercearia, não a Laticínios',
  },
  {
    test: (t) => /\b(creme vegetal|margarina|creme para barrar vegetal|creme culinario vegetal|becel|flora|planta)\b/.test(t),
    category: 'Refrigerados',
    subcategory: 'Cremes vegetais e margarinas',
    productType: 'Creme vegetal',
    confidence: 0.95,
    reason: 'Regra de exclusão: creme vegetal/margarina pertence a Refrigerados, não a Laticínios',
  },
  {
    test: (t) => /\b(bebida vegetal|bebida de soja|bebida de aveia|bebida de amendoa|bebida de arroz|leite de soja|leite de aveia|leite de amendoa)\b/.test(t),
    category: 'Bebidas',
    subcategory: 'Bebidas vegetais',
    productType: 'Bebida vegetal',
    confidence: 0.95,
    reason: 'Regra de exclusão: bebida vegetal pertence a Bebidas, não a Laticínios',
  },
  {
    test: (t) => /\b(chocolate de leite|chocolate com leite|tablete de chocolate|bombom|bombons|achocolatado em po)\b/.test(t),
    category: 'Doces e snacks',
    subcategory: 'Chocolates e bombons',
    productType: 'Chocolate',
    confidence: 0.93,
    reason: 'Regra de exclusão: chocolate de leite pertence a Doces e snacks, não a Laticínios',
  },

  // 2. LIMPEZA DO LAR E HIGIENE (antes de Mercearia/Bebidas)
  {
    test: (t) => /\b(detergente|lava tudo|amaciador|lixivia|desengordurante|limpa vidros|tira nodoas|pastilhas maquina|esfregao|papel de cozinha|rolo cozinha|guardanapo|saco do lixo)\b/.test(t),
    category: 'Limpeza do lar',
    subcategory: 'Detergentes e cuidado da casa',
    productType: 'Produto de limpeza',
    confidence: 0.96,
    reason: 'Expressão composta de limpeza doméstica',
  },
  {
    test: (t) => /\b(shampoo|champo|gel de banho|sabonete|pasta de dentes|escova de dentes|desodorizante|papel higienico|fralda|penso higienico|creme hidratante|toalhitas)\b/.test(t),
    category: 'Higiene pessoal',
    subcategory: 'Cuidados pessoais e higiene',
    productType: 'Higiene pessoal',
    confidence: 0.95,
    reason: 'Expressão composta de higiene pessoal',
  },

  // 3. CONGELADOS & REFEIÇÕES PREPARADAS
  {
    test: (t, m) => /\b(congelad|ultracongelad|gelado|cornetto|douradinhos|ervilhas congeladas|batata pre frita)\b/.test(`${t} ${m}`),
    category: 'Congelados',
    subcategory: 'Produtos congelados',
    productType: 'Congelado',
    confidence: 0.92,
    reason: 'Indicador explícito de congelado/gelado',
  },
  {
    test: (t) => /\b(lasanha|prato pronto|refeicao pronta|sopa pronta|salada pronta|empadao|wrap|sandes|hamburguer pronto)\b/.test(t),
    category: 'Refeições preparadas',
    subcategory: 'Pratos prontos',
    productType: 'Refeição preparada',
    confidence: 0.91,
    reason: 'Expressão composta de refeição preparada',
  },

  // 4. LATICÍNIOS REAIS (após todas as exclusões acima!)
  {
    test: (t) => /\b(leite condensado|leite uht|leite meio gordo|leite gordo|leite magro|leite evaporado|leite achocolatado|leite)\b/.test(t),
    category: 'Laticínios',
    subcategory: 'Leite',
    productType: 'Leite / Lácteo',
    confidence: 0.92,
    reason: 'Produto lácteo (após exclusão de bebidas vegetais)',
  },
  {
    test: (t) => /\b(iogurte|kefir|queijo|manteiga|natas|requeijao|queijo fresco|queijo flamengo|queijo curado)\b/.test(t),
    category: 'Laticínios',
    subcategory: 'Iogurtes, queijos e manteiga',
    productType: 'Laticínio',
    confidence: 0.92,
    reason: 'Produto lácteo confirmado',
  },

  // 5. CHARCUTARIA, TALHO, PEIXARIA
  {
    test: (t) => /\b(fiambre|presunto|chourico|salpicao|mortadela|bacon|linguica|morcela|paio)\b/.test(t),
    category: 'Charcutaria',
    subcategory: 'Fiambre, presunto e enchidos',
    productType: 'Charcutaria',
    confidence: 0.93,
    reason: 'Produto de charcutaria',
  },
  {
    test: (t) => /\b(febras|bife|frango|novilho|porco|vaca|peru|carne picada|alheira|salsicha fresca|entremeada|costeleta)\b/.test(t),
    category: 'Talho',
    subcategory: 'Carnes frescas',
    productType: 'Carne',
    confidence: 0.92,
    reason: 'Corte ou preparado de talho',
  },
  {
    test: (t) => /\b(bacalhau|sardinha|dourada|robalo|salmao|camarao|pescada|polvo|lula|peixe fresco|marisco)\b/.test(t),
    category: 'Peixaria',
    subcategory: 'Peixe e marisco',
    productType: 'Peixaria',
    confidence: 0.92,
    reason: 'Produto de peixaria',
  },

  // 6. PADARIA & FRUTAS E LEGUMES
  {
    test: (t) => /\b(pao de agua|papo seco|broa de milho|pao de lo|pao|broa|croissant|regueifa|baguete|carcaca|bolo rei|pastel de nata)\b/.test(t),
    category: 'Padaria',
    subcategory: 'Pão e pastelaria',
    productType: 'Padaria',
    confidence: 0.91,
    reason: 'Produto de padaria e pastelaria',
  },
  {
    test: (t) => /\b(maca|banana|laranja|pera|morango|uva|limao|tomate|batata|cebola|alho|alface|cenoura|couve|horta|fruta|legume)\b/.test(t),
    category: 'Frutas e legumes',
    subcategory: 'Frescos da horta e pomar',
    productType: 'Fruta / Legume',
    confidence: 0.90,
    reason: 'Fruta ou legume fresco',
  },

  // 7. DOCES E SNACKS
  {
    test: (t) => /\b(bolacha|biscoito|cereais recheados|choco bolas|chocolate|batata frita|aperitivo|pipoca|goma|rebuçado|rebucado|snack|barra de cereais)\b/.test(t),
    category: 'Doces e snacks',
    subcategory: 'Bolachas, chocolates e aperitivos',
    productType: 'Doce / Snack',
    confidence: 0.90,
    reason: 'Doce, bolacha ou snack',
  },

  // 8. BEBIDAS
  {
    test: (t) => /\b(agua mineral|agua sem gas|agua com gas|agua|sumo|nectar|refrigerante|cola|cerveja|vinho|cha frio|cafe|capsulas de cafe|ice tea)\b/.test(t),
    category: 'Bebidas',
    subcategory: 'Águas, sumos, vinhos e café',
    productType: 'Bebida',
    confidence: 0.90,
    reason: 'Bebida identificada',
  },

  // 9. REFRIGERADOS GENÉRICOS
  {
    test: (t) => /\b(massa fresca|massa folhada|massa quebrada|hummus|homus|tofu|pudim fresco|gelatina fresca)\b/.test(t),
    category: 'Refrigerados',
    subcategory: 'Massas frescas e refrigerados',
    productType: 'Refrigerado',
    confidence: 0.88,
    reason: 'Produto refrigerado',
  },

  // 10. MERCEARIA
  {
    test: (t) => /\b(azeite|oleo|vinagre|arroz|massa|esparguete|farinha|acucar|sal fino|sal grosso|atum em lata|conserva|feijao|grao|lentilha|cereal|cereais|compota|mel|molho de tomate|maionese|mostarda|ketchup)\b/.test(t),
    category: 'Mercearia',
    subcategory: 'Despensa e essenciais',
    productType: 'Mercearia',
    confidence: 0.89,
    reason: 'Produto de mercearia e despensa',
  },
];

function mapLegacyCategory(raw?: string): { category: H01Category; confidence: number } | null {
  const r = normalizePlain(raw);
  if (!r || r === 'marca propria amanhecer' || r === 'outros produtos') return null;
  const exact = H01_CATEGORIES.find((c) => normalizePlain(c) === r);
  if (exact) return { category: exact, confidence: 0.78 };
  if (r.includes('fruta') || r.includes('legum')) return { category: 'Frutas e legumes', confidence: 0.75 };
  if (r.includes('padaria') || r.includes('pastel')) return { category: 'Padaria', confidence: 0.75 };
  if (r.includes('talho')) return { category: 'Talho', confidence: 0.75 };
  if (r.includes('charcut')) return { category: 'Charcutaria', confidence: 0.75 };
  if (r.includes('peix')) return { category: 'Peixaria', confidence: 0.75 };
  if (r.includes('laticin') || r.includes('lact')) return { category: 'Laticínios', confidence: 0.72 };
  if (r.includes('limpeza')) return { category: 'Limpeza do lar', confidence: 0.75 };
  if (r.includes('higiene')) return { category: 'Higiene pessoal', confidence: 0.75 };
  if (r.includes('congelad')) return { category: 'Congelados', confidence: 0.75 };
  if (r.includes('bebida')) return { category: 'Bebidas', confidence: 0.72 };
  if (r.includes('mercearia')) return { category: 'Mercearia', confidence: 0.68 };
  return null;
}

export function toConfidenceLevel(score: number): ConfidenceLevel {
  if (score >= 0.85) return 'alta';
  if (score >= 0.65) return 'media';
  return 'duvidosa';
}

export function classifyCommercialProduct(input: ClassifiableInput): ClassificationResult {
  const brand = resolveBrand(input);
  const attributes = extractAttributes(input);

  // 1. Preservação estrita de classificação manual do administrador
  if (input.classificationLocked || (input.manualCategory && H01_CATEGORIES.includes(input.manualCategory as H01Category))) {
    const manualCat = (input.manualCategory as H01Category) || (input.category as H01Category) || 'Outros produtos';
    return {
      category: manualCat,
      subcategory: input.manualSubcategory || input.subcategory || 'Classificação manual',
      productType: manualCat,
      brand,
      attributes,
      confidence: 1.0,
      confidenceLevel: 'alta',
      source: 'manual',
      reason: 'Classificação manual preservada (bloqueada contra sobrescrita automática)',
    };
  }

  const text = normalizePlain(`${input.name} ${input.description || ''}`);
  const meta = normalizePlain(`${(input.rawCategories || []).join(' ')} ${input.category || ''}`);

  // 2. Regras compostas e exclusões pela natureza do produto
  for (const rule of COMPOUND_RULES) {
    if (rule.test(text, meta)) {
      return {
        category: rule.category,
        subcategory: rule.subcategory,
        productType: rule.productType,
        brand,
        attributes,
        confidence: rule.confidence,
        confidenceLevel: toConfidenceLevel(rule.confidence),
        source: 'regra_composta',
        reason: rule.reason,
      };
    }
  }

  // 3. Metadados de categoria (Open Food Facts / importação)
  const fromMeta = mapLegacyCategory((input.rawCategories || [])[0] || input.category);
  if (fromMeta) {
    return {
      category: fromMeta.category,
      subcategory: 'Geral',
      productType: fromMeta.category,
      brand,
      attributes,
      confidence: fromMeta.confidence,
      confidenceLevel: toConfidenceLevel(fromMeta.confidence),
      source: 'metadados',
      reason: 'Classificado via metadados de categoria',
    };
  }

  // 4. Fallback com confiança duvidosa -> entra na fila de revisão administrativa
  return {
    category: 'Outros produtos',
    subcategory: 'Por classificar',
    productType: 'Indefinido',
    brand,
    attributes,
    confidence: 0.4,
    confidenceLevel: 'duvidosa',
    source: 'fallback',
    reason: 'Sem regra composta nem metadados conclusivos — encaminhado para revisão manual',
  };
}
