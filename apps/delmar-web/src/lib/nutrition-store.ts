import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';

export type NutritionAreaId =
  | 'informacao-nutricional'
  | 'alimentacao-equilibrada'
  | 'conheca-os-alimentos'
  | 'receitas-saudaveis'
  | 'ingredientes-alergenios'
  | 'escolhas-inteligentes';

export interface NutritionEntry {
  id: string;
  area: NutritionAreaId;
  title: string;
  summary: string;
  details: string;
  /** Categorias do catálogo associadas (sem duplicar base de dados). */
  relatedCategories: string[];
  /** Termos para filtrar produtos do catálogo existente. */
  catalogKeywords: string[];
  allergens?: string[];
  sourceNote: string;
  validated: boolean;
  updatedAt: string;
}

export const NUTRITION_AREAS: Array<{ id: NutritionAreaId; label: string; shortDesc: string }> = [
  { id: 'informacao-nutricional', label: 'Informação nutricional', shortDesc: 'Leitura de rótulos e valores de referência (Reg. UE 1169/2011).' },
  { id: 'alimentacao-equilibrada', label: 'Alimentação equilibrada', shortDesc: 'Variedade diária, hidratação e proporções do prato.' },
  { id: 'conheca-os-alimentos', label: 'Conheça os alimentos', shortDesc: 'Características nutricionais verificadas dos alimentos.' },
  { id: 'receitas-saudaveis', label: 'Receitas saudáveis', shortDesc: 'Sugestões práticas e económicas com produtos do dia a dia.' },
  { id: 'ingredientes-alergenios', label: 'Ingredientes e alergénios', shortDesc: 'Os 14 alergénios de declaração obrigatória na UE.' },
  { id: 'escolhas-inteligentes', label: 'Escolhas inteligentes', shortDesc: 'Comparação por 100g/100ml e planeamento semanal.' },
];

export const DEFAULT_NUTRITION_ENTRIES: NutritionEntry[] = [
  {
    id: 'nut-rotulos-100g',
    area: 'informacao-nutricional',
    title: 'Como ler a tabela nutricional por 100 g ou 100 ml',
    summary: 'O Regulamento (UE) n.º 1169/2011 obriga à indicação de energia (kJ/kcal), lípidos, ácidos gordos saturados, hidratos de carbono, açúcares, proteínas e sal por 100 g ou 100 ml.',
    details: 'Comparar produtos por 100 g ou 100 ml permite avaliar de forma objetiva o teor de sal, açúcares e gorduras saturadas entre diferentes marcas, independentemente do tamanho da embalagem.',
    relatedCategories: ['Mercearia', 'Laticínios', 'Bebidas'],
    catalogKeywords: ['leite', 'azeite', 'cereais', 'arroz'],
    sourceNote: 'Regulamento (UE) n.º 1169/2011 — Informação aos consumidores sobre os géneros alimentícios.',
    validated: true,
    updatedAt: '2026-12-19',
  },
  {
    id: 'nut-prato-equilibrado',
    area: 'alimentacao-equilibrada',
    title: 'Equilíbrio diário e Roda dos Alimentos Portuguesa',
    summary: 'Uma alimentação equilibrada combina hortícolas, fruta, cereais ou leguminosas, fontes de proteína e água ao longo do dia.',
    details: 'A variedade entre grupos alimentares contribui para o aporte normal de fibras, vitaminas e minerais. Esta informação tem caráter educativo geral e não substitui aconselhamento clínico individual.',
    relatedCategories: ['Frutas e legumes', 'Peixaria', 'Padaria'],
    catalogKeywords: ['maca', 'pao', 'broa', 'horta'],
    sourceNote: 'Direção-Geral da Saúde (DGS) — Roda dos Alimentos Mediterrânica.',
    validated: true,
    updatedAt: '2026-12-19',
  },
  {
    id: 'nut-azeite-leguminosas',
    area: 'conheca-os-alimentos',
    title: 'Azeite virgem extra, leguminosas e cereais',
    summary: 'Alimentos base da dieta mediterrânica com perfil nutricional rico em ácidos gordos monoinsaturados (no azeite) e fibra alimentar (nas leguminosas e cereais).',
    details: 'O azeite é uma gordura de origem vegetal composta maioritariamente por ácido oleico. As leguminosas (feijão, grão, lentilhas) fornecem proteína vegetal e fibra, sendo opções económicas para refeições familiares.',
    relatedCategories: ['Mercearia'],
    catalogKeywords: ['azeite', 'feijao', 'grao', 'arroz'],
    sourceNote: 'Tabela da Composição de Alimentos — INSA (Instituto Nacional de Saúde Doutor Ricardo Jorge).',
    validated: true,
    updatedAt: '2026-12-19',
  },
  {
    id: 'nut-receita-economica',
    area: 'receitas-saudaveis',
    title: 'Salada morna de grão-de-bico com legumes e azeite',
    summary: 'Refeição económica, rápida e equilibrada para 4 pessoas com ingredientes habituais da despensa e da horta.',
    details: 'Ingredientes: 1 frasco de grão-de-bico cozido, tomate, cebola, salsa, 1 fio de azeite e ervas aromáticas. Escorra e passe o grão por água, junte os legumes picados e tempere com moderação no sal.',
    relatedCategories: ['Mercearia', 'Frutas e legumes'],
    catalogKeywords: ['grao', 'azeite', 'tomate'],
    sourceNote: 'Sugestão culinária educativa Delmar — sem alegações terapêuticas.',
    validated: true,
    updatedAt: '2026-12-19',
  },
  {
    id: 'nut-14-alergenios',
    area: 'ingredientes-alergenios',
    title: 'Os 14 alergénios de declaração obrigatória na União Europeia',
    summary: 'Na lista de ingredientes, os alergénios devem surgir destacados (por exemplo, em negrito) para leitura rápida.',
    details: 'Lista oficial UE: cereais que contêm glúten, crustáceos, ovos, peixes, amendoins, soja, leite (incluindo lactose), frutos de casca rija, aipo, mostarda, sementes de sésamo, dióxido de enxofre e sulfitos (>10 mg/kg ou mg/L), tremoço e moluscos.',
    relatedCategories: ['Padaria', 'Laticínios', 'Mercearia', 'Doces e snacks'],
    catalogKeywords: ['leite', 'amendoim', 'pao', 'bolacha'],
    allergens: ['Glúten', 'Leite', 'Amendoins', 'Frutos de casca rija', 'Soja', 'Ovos', 'Peixe', 'Moluscos'],
    sourceNote: 'Anexo II do Regulamento (UE) n.º 1169/2011.',
    validated: true,
    updatedAt: '2026-12-19',
  },
  {
    id: 'nut-escolhas-supermercado',
    area: 'escolhas-inteligentes',
    title: 'Lista semanal e leitura da lista de ingredientes',
    summary: 'Os ingredientes são apresentados por ordem decrescente de peso no momento da preparação do alimento.',
    details: 'Planear as refeições antes de ir ao supermercado ajuda a reduzir o desperdício alimentar, controlar o orçamento familiar e privilegiar produtos frescos da época.',
    relatedCategories: ['Frutas e legumes', 'Mercearia', 'Refrigerados'],
    catalogKeywords: ['fruta', 'legume', 'arroz', 'iogurte'],
    sourceNote: 'Regulamento (UE) n.º 1169/2011 e boas práticas de consumo consciente.',
    validated: true,
    updatedAt: '2026-12-19',
  },
];

const DATA_FILE = path.join(process.env.DATA_DIR || path.join(process.cwd(), 'data'), 'nutricao.json');
let queue: Promise<unknown> = Promise.resolve();

export async function getNutritionEntries({ includeUnvalidated = false } = {}): Promise<NutritionEntry[]> {
  let list: NutritionEntry[] = DEFAULT_NUTRITION_ENTRIES;
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      list = parsed;
    }
  } catch {
    list = DEFAULT_NUTRITION_ENTRIES;
  }
  return includeUnvalidated ? list : list.filter((e) => e.validated);
}

export function upsertNutritionEntry(input: Partial<NutritionEntry> & { title: string; area: NutritionAreaId }): Promise<NutritionEntry> {
  const next = queue.then(async () => {
    const current = [...(await getNutritionEntries({ includeUnvalidated: true }))];
    const id = (input.id && input.id.trim()) || `nut-${Date.now()}`;
    const entry: NutritionEntry = {
      id,
      area: input.area,
      title: String(input.title).trim().slice(0, 140),
      summary: String(input.summary || '').trim().slice(0, 500),
      details: String(input.details || '').trim().slice(0, 1500),
      relatedCategories: Array.isArray(input.relatedCategories) ? input.relatedCategories : [],
      catalogKeywords: Array.isArray(input.catalogKeywords) ? input.catalogKeywords : [],
      allergens: Array.isArray(input.allergens) ? input.allergens : undefined,
      sourceNote: String(input.sourceNote || 'Informação verificada pelo administrador Delmar.').trim().slice(0, 240),
      validated: Boolean(input.validated),
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    const idx = current.findIndex((x) => x.id === id);
    if (idx >= 0) current[idx] = entry;
    else current.unshift(entry);
    await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
    const tmp = `${DATA_FILE}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(current, null, 2), { encoding: 'utf8', mode: 0o600 });
    await fs.rename(tmp, DATA_FILE);
    return entry;
  });
  queue = next.catch(() => undefined);
  return next as Promise<NutritionEntry>;
}
