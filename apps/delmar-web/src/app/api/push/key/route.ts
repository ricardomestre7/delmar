import { NextResponse } from 'next/server';
import { getVapidKeys } from '@/lib/push-store';

/** Chave pública VAPID (pública por natureza). */
export async function GET() {
  try {
    return NextResponse.json({ publicKey: getVapidKeys().publicKey }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Notificações indisponíveis.' }, { status: 503 });
  }
}
