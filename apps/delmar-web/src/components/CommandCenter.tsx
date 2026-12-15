'use client';

import { useCallback, useEffect, useState } from 'react';
import { BellRing, Megaphone, PackageCheck, QrCode, ShieldCheck, ShoppingBasket, Store, Users, Wifi } from 'lucide-react';

type Data = {
  generatedAt: string;
  today: { orders: number; total: number; average: number; pickup: number; delivery: number };
  queue: { pendente: number; em_preparacao: number; pronto: number };
  byHour: Array<{ hour: number; orders: number }>;
  week: Array<{ date: string; orders: number; total: number }>;
  topProducts: Array<{ name: string; qty: number; total: number }>;
  catalog: { total: number; outOfStock: number; onOffer: number; noPrice: number };
  customers: { subscribers: number; lastPromo: { title: string; sentAt: string; delivered: number } | null };
  team: { active: number; suspended: number; unreadByMod: Array<{ name: string; unread: number }> };
  dailyClose: { date: string; revenue: number; transactions: number } | null;
  system: { supportAccess: boolean; displays: boolean };
};

const eur = (n: number) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(n);
const weekday = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('pt-PT', { weekday: 'short' }).replace('.', '');
const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/** Barras de uma só série (sem legenda), com valor ao passar o dedo/rato. */
function Bars({ values, labels, format, highlight }: { values: number[]; labels: string[]; format: (n: number) => string; highlight?: number }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-28 items-end gap-[2px]" role="img" aria-label={labels.map((l, i) => `${l}: ${format(values[i])}`).join('; ')}>
      {values.map((v, i) => (
        <div key={i} className="group relative flex h-full flex-1 flex-col justify-end">
          <div
            className={`rounded-t-[4px] transition-colors ${i === highlight ? 'bg-amh-red' : 'bg-amh-navy/80 group-hover:bg-amh-navy'}`}
            style={{ height: `${v ? Math.max(4, (v / max) * 100) : 0}%` }}
          />
          <span className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-stone-900 px-2 py-0.5 text-[11px] font-bold text-white group-hover:block">
            {labels[i]} · {format(v)}
          </span>
        </div>
      ))}
    </div>
  );
}

function Tile({ label, value, hint, tone = 'plain' }: { label: string; value: string; hint?: string; tone?: 'plain' | 'alert' | 'good' }) {
  const ring = tone === 'alert' ? 'border-amber-300 bg-amber-50' : tone === 'good' ? 'border-emerald-200 bg-emerald-50' : 'border-stone-200 bg-white';
  return (
    <div className={`rounded-2xl border p-4 ${ring}`}>
      <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tabular-nums text-amh-navy">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-stone-600">{hint}</p>}
    </div>
  );
}

export default function CommandCenter() {
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/dashboard', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Indisponível.');
      setD(j); setErr('');
    } catch (e) { setErr(e instanceof Error ? e.message : 'Sem ligação.'); }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);

  if (!d) return <section className="mt-6 rounded-3xl border border-stone-200 bg-white p-6 text-sm text-stone-500">{err || 'A carregar o centro de comando…'}</section>;

  const nowHour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', hour12: false }).format(new Date())) % 24;
  const hours = d.byHour.slice(7, 22); // horário útil 07h–21h
  const unreadTotal = d.team.unreadByMod.reduce((s, m) => s + m.unread, 0);

  return (
    <section className="mt-6 overflow-hidden rounded-3xl border border-stone-200 bg-stone-50 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-amh-navy px-6 py-5 text-white">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/70">Centro de comando · Encarregado</p>
          <h2 className="mt-1 text-2xl font-extrabold">Hoje no Delmar</h2>
        </div>
        <p className="flex items-center gap-2 text-xs font-semibold text-white/80">
          <span className={`h-2.5 w-2.5 rounded-full ${err ? 'bg-amber-400' : 'animate-pulse bg-emerald-400'}`} />
          {err ? 'Sem ligação — a tentar de novo' : `Ao vivo · atualizado ${new Date(d.generatedAt).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`}
        </p>
      </div>

      <div className="space-y-6 p-5 sm:p-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile label="Encomendas hoje" value={String(d.today.orders)} hint={`${d.today.pickup} levantamento · ${d.today.delivery} entrega`} />
          <Tile label="Valor encomendado hoje" value={eur(d.today.total)} hint={d.today.orders ? `Média ${eur(d.today.average)} por encomenda` : 'Ainda sem encomendas'} />
          <Tile label="Por tratar" value={String(d.queue.pendente)} hint={`${d.queue.em_preparacao} em preparação · ${d.queue.pronto} prontas`} tone={d.queue.pendente ? 'alert' : 'good'} />
          <Tile label="Clientes com a app" value={String(d.customers.subscribers)} hint="Inscritos para receber promoções" />
        </div>

        <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
          <div className="rounded-2xl border border-stone-200 bg-white p-4">
            <p className="text-sm font-extrabold text-amh-navy">Encomendas por hora — hoje</p>
            <p className="mb-8 text-xs text-stone-500">Das 7h às 21h · a hora atual a vermelho</p>
            <Bars values={hours.map((h) => h.orders)} labels={hours.map((h) => `${h.hour}h`)} format={(n) => `${n} encomenda${n === 1 ? '' : 's'}`} highlight={hours.findIndex((h) => h.hour === nowHour)} />
            <div className="mt-1 flex justify-between text-[10px] text-stone-400"><span>7h</span><span>14h</span><span>21h</span></div>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-4">
            <p className="text-sm font-extrabold text-amh-navy">Valor encomendado — últimos 7 dias</p>
            <p className="mb-8 text-xs text-stone-500">Total {eur(d.week.reduce((s, w) => s + w.total, 0))} em {d.week.reduce((s, w) => s + w.orders, 0)} encomendas</p>
            <Bars values={d.week.map((w) => w.total)} labels={d.week.map((w) => weekday(w.date))} format={eur} highlight={6} />
            <div className="mt-1 flex justify-between text-[10px] text-stone-400">{d.week.map((w) => <span key={w.date}>{weekday(w.date)}</span>)}</div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
          <div className="rounded-2xl border border-stone-200 bg-white p-4">
            <p className="flex items-center gap-2 text-sm font-extrabold text-amh-navy"><ShoppingBasket className="h-4 w-4" /> Mais pedidos (7 dias)</p>
            <ol className="mt-3 space-y-1.5 text-sm">
              {d.topProducts.length === 0 && <li className="text-stone-500">Ainda sem encomendas esta semana.</li>}
              {d.topProducts.map((p, i) => (
                <li key={p.name} className="flex justify-between gap-2"><span className="truncate">{i + 1}. {p.name}</span><span className="shrink-0 font-bold tabular-nums">{p.qty} un.</span></li>
              ))}
            </ol>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-4">
            <p className="flex items-center gap-2 text-sm font-extrabold text-amh-navy"><Users className="h-4 w-4" /> Equipa</p>
            <p className="mt-2 text-sm">{d.team.active} moderadora{d.team.active === 1 ? '' : 's'} ativa{d.team.active === 1 ? '' : 's'}{d.team.suspended ? ` · ${d.team.suspended} suspensa${d.team.suspended > 1 ? 's' : ''}` : ''}</p>
            <ul className="mt-2 space-y-1 text-sm">
              {d.team.unreadByMod.map((m) => (
                <li key={m.name} className="flex justify-between"><span>{m.name}</span><span className={`font-bold ${m.unread ? 'text-amber-700' : 'text-emerald-700'}`}>{m.unread ? `${m.unread} aviso${m.unread > 1 ? 's' : ''} por ler` : 'Tudo lido'}</span></li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-4">
            <p className="flex items-center gap-2 text-sm font-extrabold text-amh-navy"><Store className="h-4 w-4" /> Loja e sistema</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              <li className="flex justify-between"><span>Produtos no catálogo</span><strong>{d.catalog.total}</strong></li>
              <li className="flex justify-between"><span>Esgotados</span><strong className={d.catalog.outOfStock ? 'text-amber-700' : ''}>{d.catalog.outOfStock}</strong></li>
              <li className="flex justify-between"><span>Em promoção</span><strong>{d.catalog.onOffer}</strong></li>
              <li className="flex justify-between"><span>Último fecho diário</span><strong>{d.dailyClose ? `${eur(d.dailyClose.revenue)} (${d.dailyClose.date.slice(8)}/${d.dailyClose.date.slice(5, 7)})` : '—'}</strong></li>
              <li className="flex items-center justify-between"><span className="flex items-center gap-1"><Wifi className="h-3.5 w-3.5" /> Avisadores dos setores</span><strong>{d.system.displays ? 'Ligados' : 'Por instalar'}</strong></li>
              <li className="flex items-center justify-between"><span className="flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> Suporte CylinderMargin</span><strong>{d.system.supportAccess ? 'Ativo' : 'Desligado'}</strong></li>
            </ul>
          </div>
        </div>

        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-500">Ações rápidas</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              { id: 'sec-avisos', label: unreadTotal ? `Avisar equipa (${unreadTotal} por ler)` : 'Avisar a equipa', Icon: BellRing },
              { id: 'sec-encomendas', label: d.queue.pendente ? `Tratar ${d.queue.pendente} pedido${d.queue.pendente > 1 ? 's' : ''}` : 'Ver encomendas', Icon: PackageCheck },
              { id: 'sec-promocoes', label: 'Enviar promoção', Icon: Megaphone },
              { id: 'sec-equipa', label: 'Gerir equipa', Icon: Users },
              { id: 'sec-qr', label: 'QR Code da loja', Icon: QrCode },
            ].map(({ id, label, Icon }) => (
              <button key={id} type="button" onClick={() => go(id)} className="flex items-center justify-center gap-2 rounded-2xl bg-white px-3 py-3 text-xs font-bold text-amh-navy shadow-sm ring-1 ring-stone-200 transition hover:bg-amh-red hover:text-white">
                <Icon className="h-4 w-4 shrink-0" /> {label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-[11px] text-stone-500">Números do sistema Delmar (encomendas online, app, equipa). As vendas da caixa entram pelo fecho diário.</p>
      </div>
    </section>
  );
}
