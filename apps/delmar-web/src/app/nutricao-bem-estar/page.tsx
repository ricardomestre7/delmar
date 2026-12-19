import type { Metadata } from 'next';
import NutritionClient from '@/components/NutritionClient';
import { getNutritionEntries, NUTRITION_AREAS } from '@/lib/nutrition-store';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Nutrição & Bem-estar',
  description: 'Conheça melhor o que consome. Informação, conhecimento e escolhas conscientes para toda a família no Delmar Supermercados.',
};

export default async function NutricaoBemEstarPage() {
  const entries = await getNutritionEntries();
  return <NutritionClient areas={NUTRITION_AREAS} entries={entries} />;
}
