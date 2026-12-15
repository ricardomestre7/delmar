import { NextResponse } from 'next/server';
import { getSupportPassword, isOwnerAuthenticated, listModerators } from '@/lib/internal-auth';
import { listOrders } from '@/lib/orders-store';
import { getCatalogProducts } from '@/lib/catalog-store';
import { readEconomicDays } from '@/lib/economy';
import { pushStats } from '@/lib/push-store';
import { noticesFor } from '@/lib/staff-notices';

/** Centro de comando do encarregado: números reais do sistema, calculados no momento. */
const dayKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const hourOf = (d: Date) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', hour12: false }).format(d)) % 24;
const r2 = (n: number) => Math.round(n * 100) / 100;

export async function GET() {
  if (!(await isOwnerAuthenticated())) {
    return NextResponse.json({ error: 'Reservado ao encarregado da loja.' }, { status: 403 });
  }
  const [orders, catalog, days] = await Promise.all([listOrders(), getCatalogProducts(), readEconomicDays().catch(() => [])]);
  const now = new Date();
  const today = dayKey(now);
  const last7: string[] = [];
  for (let i = 6; i >= 0; i--) last7.push(dayKey(new Date(now.getTime() - i * 86400000)));

  const valid = orders.filter((o) => o.status !== undefined);
  const todays = valid.filter((o) => dayKey(new Date(o.createdAt)) === today);
  const byHour = Array.from({ length: 24 }, (_, h) => ({ hour: h, orders: 0 }));
  todays.forEach((o) => { byHour[hourOf(new Date(o.createdAt))].orders++; });

  const week = last7.map((d) => {
    const list = valid.filter((o) => dayKey(new Date(o.createdAt)) === d);
    return { date: d, orders: list.length, total: r2(list.reduce((s, o) => s + o.total, 0)) };
  });
  const weekOrders = valid.filter((o) => last7.includes(dayKey(new Date(o.createdAt))));
  const products = new Map<string, { name: string; qty: number; total: number }>();
  weekOrders.forEach((o) => o.items.forEach((i) => {
    const p = products.get(i.productId) || { name: i.name, qty: 0, total: 0 };
    p.qty += i.quantity; p.total = r2(p.total + i.lineTotal);
    products.set(i.productId, p);
  }));

  const mods = listModerators();
  const notices = noticesFor({ role: 'encarregado', id: '-' });
  const unreadByMod = mods.filter((m) => m.active).map((m) => ({
    name: m.name,
    unread: notices.filter((n) => (n.to === 'todos' || n.to === m.id) && !n.readBy.some((x) => x.id === m.id)).length,
  }));
  const push = pushStats();
  const lastDay = [...days].sort((a, b) => b.date.localeCompare(a.date))[0] || null;
  const todayTotal = r2(todays.reduce((s, o) => s + o.total, 0));

  return NextResponse.json({
    generatedAt: now.toISOString(),
    today: {
      orders: todays.length,
      total: todayTotal,
      average: todays.length ? r2(todayTotal / todays.length) : 0,
      pickup: todays.filter((o) => o.fulfillment === 'levantamento').length,
      delivery: todays.filter((o) => o.fulfillment === 'entrega_furadouro').length,
    },
    queue: {
      pendente: valid.filter((o) => o.status === 'pendente').length,
      em_preparacao: valid.filter((o) => o.status === 'em_preparacao').length,
      pronto: valid.filter((o) => o.status === 'pronto').length,
    },
    byHour,
    week,
    topProducts: [...products.values()].sort((a, b) => b.qty - a.qty).slice(0, 5),
    catalog: {
      total: catalog.length,
      outOfStock: catalog.filter((p) => !p.inStock).length,
      onOffer: catalog.filter((p) => p.isFlyerOffer).length,
      noPrice: catalog.filter((p) => !(p.price > 0)).length,
    },
    customers: { subscribers: push.subscribers, lastPromo: push.history[0] || null },
    team: { active: mods.filter((m) => m.active).length, suspended: mods.filter((m) => !m.active).length, unreadByMod },
    dailyClose: lastDay,
    system: {
      supportAccess: Boolean(getSupportPassword()),
      displays: (process.env.AVISOS_TOKEN || '').trim().length >= 24,
    },
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
