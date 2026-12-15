import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { MEDIA_NAME, mediaDir } from '@/lib/media-store';

const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };

/** Serve as fotografias da loja (nomes aleatórios, só imagens). */
export async function GET(_req: NextRequest, context: { params: Promise<{ name: string }> }) {
  const { name } = await context.params;
  if (!MEDIA_NAME.test(name)) return new NextResponse('Imagem não encontrada.', { status: 404 });
  try {
    const bytes = await fs.readFile(path.join(mediaDir(), name));
    return new NextResponse(new Uint8Array(bytes), {
      headers: { 'Content-Type': TYPES[name.split('.').pop()!], 'Cache-Control': 'public, max-age=86400, immutable', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return new NextResponse('Imagem não encontrada.', { status: 404 });
  }
}
