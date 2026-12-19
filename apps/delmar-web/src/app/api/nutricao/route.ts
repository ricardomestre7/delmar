import { NextRequest, NextResponse } from 'next/server';
import { isStaffAuthenticated } from '@/lib/internal-auth';
import {
  getNutritionEntries,
  NUTRITION_AREAS,
  upsertNutritionEntry,
  type NutritionAreaId,
} from '@/lib/nutrition-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const wantAll = searchParams.get('all') === '1';
  if (wantAll && !(await isStaffAuthenticated())) {
    return NextResponse.json({ error: 'Acesso restrito à equipa.' }, { status: 401 });
  }
  const entries = await getNutritionEntries({ includeUnvalidated: wantAll });
  return NextResponse.json({ areas: NUTRITION_AREAS, entries });
}

export async function POST(req: NextRequest) {
  if (!(await isStaffAuthenticated())) {
    return NextResponse.json({ error: 'Acesso restrito à equipa.' }, { status: 401 });
  }
  try {
    const body = (await req.json()) as {
      id?: string;
      area?: NutritionAreaId;
      title?: string;
      summary?: string;
      details?: string;
      relatedCategories?: string[];
      catalogKeywords?: string[];
      allergens?: string[];
      sourceNote?: string;
      validated?: boolean;
    };
    if (!body.title?.trim() || !body.area) {
      return NextResponse.json({ error: 'Título e área são obrigatórios.' }, { status: 400 });
    }
    const entry = await upsertNutritionEntry({
      id: body.id,
      area: body.area,
      title: body.title,
      summary: body.summary,
      details: body.details,
      relatedCategories: body.relatedCategories,
      catalogKeywords: body.catalogKeywords,
      allergens: body.allergens,
      sourceNote: body.sourceNote,
      validated: body.validated ?? false,
    });
    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao guardar conteúdo nutricional.' },
      { status: 400 }
    );
  }
}
