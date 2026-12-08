import { NextRequest, NextResponse } from 'next/server';
import { isStaffAuthenticated } from '@/lib/internal-auth';
import { readReferences } from '@/lib/reference-library';
import { readHiddenReferences, setReferenceVisibility } from '@/lib/reference-visibility';

export async function GET() {
  if (!(await isStaffAuthenticated())) return NextResponse.json({ error: 'Autenticação necessária.' }, { status: 401 });
  try { return NextResponse.json({ hiddenEans: await readHiddenReferences() }); }
  catch { return NextResponse.json({ error: 'Falha ao consultar visibilidade.' }, { status: 500 }); }
}

export async function POST(req: NextRequest) {
  if (!(await isStaffAuthenticated())) return NextResponse.json({ error: 'Autenticação necessária.' }, { status: 401 });
  try {
    const body = await req.json();
    const eans: unknown = body.eans;
    if (!Array.isArray(eans) || !eans.length || eans.length > 1000 || !eans.every(e => typeof e === 'string' && /^\d{8,14}$/.test(e)) || typeof body.hidden !== 'boolean') {
      return NextResponse.json({ error: 'Seleção inválida.' }, { status: 400 });
    }
    const known = new Set((await readReferences()).map(r => r.ean));
    if (!eans.every(e => known.has(e))) return NextResponse.json({ error: 'Referência desconhecida.' }, { status: 400 });
    const count = await setReferenceVisibility(eans, body.hidden);
    return NextResponse.json({ ok: true, hiddenCount: count });
  } catch { return NextResponse.json({ error: 'Não foi possível guardar a seleção.' }, { status: 500 }); }
}
