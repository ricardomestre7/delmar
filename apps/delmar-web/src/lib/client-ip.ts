import type { NextRequest } from 'next/server';

/**
 * IP do cliente para limites de pedidos.
 * Usa a ÚLTIMA entrada de X-Forwarded-For (acrescentada pelo proxy do Coolify),
 * que o visitante não consegue forjar; a primeira entrada é escrita pelo cliente.
 */
export function clientIp(req: NextRequest): string {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) {
    const parts = xff.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }
  return req.headers.get('x-real-ip')?.trim() || 'local';
}

const buckets = new Map<string, { n: number; until: number }>();

/** Limite simples em memória: devolve false quando excede `max` em `windowMs`. */
export function allowRequest(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  if (buckets.size > 20000) for (const [k, v] of buckets) if (v.until < now) buckets.delete(k);
  let b = buckets.get(key);
  if (!b || b.until < now) {
    b = { n: 0, until: now + windowMs };
    buckets.set(key, b);
  }
  return ++b.n <= max;
}

/** Origem esperada (PUBLIC_ORIGIN ou cabeçalhos do proxy). */
export function expectedOrigin(req: NextRequest): string {
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.nextUrl.protocol.replace(':', '');
  const host = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || req.headers.get('host');
  return (process.env.PUBLIC_ORIGIN || (host ? `${proto}://${host}` : req.nextUrl.origin)).replace(/\/$/, '');
}

/** Pedido vindo de outro site? (sem cabeçalho Origin = aceite, como nas restantes rotas). */
export function badOrigin(req: NextRequest): boolean {
  const o = req.headers.get('origin');
  return Boolean(o && o.replace(/\/$/, '') !== expectedOrigin(req));
}
