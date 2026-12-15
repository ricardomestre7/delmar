'use client';

import { useEffect, useRef, useState } from 'react';
import { BellRing } from 'lucide-react';

/**
 * Aviso claro de pedidos novos para o encarregado e as moderadoras:
 * verifica a cada 20 segundos, mostra o número em grande, toca um sinal
 * curto e, se autorizado, mostra uma notificação no ecrã.
 */
export default function NewOrdersAlert({ onNew }: { onNew?: () => void }) {
  const [pending, setPending] = useState<number | null>(null);
  const [latest, setLatest] = useState<string>('');
  const known = useRef<Set<string> | null>(null);

  useEffect(() => {
    let alive = true;
    async function check() {
      try {
        const r = await fetch('/api/orders', { cache: 'no-store' });
        if (!r.ok) return;
        const d = await r.json();
        const pend = (d.orders as Array<{ id: string; code: string; status: string; items: Array<{ quantity: number; name: string; unit: string }> }>).filter((o) => o.status === 'pendente');
        if (!alive) return;
        setPending(pend.length);
        const ids = new Set(pend.map((o) => o.id));
        if (known.current) {
          const fresh = pend.filter((o) => !known.current!.has(o.id));
          if (fresh.length) {
            const o = fresh[0];
            const resumo = o.items.slice(0, 2).map((i) => `${i.quantity}× ${i.name}`).join(', ') + (o.items.length > 2 ? '…' : '');
            setLatest(`${o.code}: ${resumo}`);
            beep();
            try { if (Notification.permission === 'granted') new Notification('Pedido novo — Delmar', { body: resumo, icon: '/icons/icon-192.png' }); } catch { /* sem notificações */ }
            onNew?.();
          }
        }
        known.current = ids;
      } catch { /* tenta de novo no próximo ciclo */ }
    }
    check();
    const t = setInterval(check, 20000);
    return () => { alive = false; clearInterval(t); };
  }, [onNew]);

  function beep() {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      [0, 0.25].forEach((t) => {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.frequency.value = 880; g.gain.value = 0.15;
        o.connect(g); g.connect(ctx.destination);
        o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.15);
      });
    } catch { /* sem som */ }
  }

  const on = (pending ?? 0) > 0;
  return (
    <div className={`mt-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl border p-5 shadow-sm ${on ? 'border-emerald-300 bg-emerald-50' : 'border-stone-200 bg-white'}`}>
      <div className="flex items-center gap-3">
        <span className={`h-4 w-4 rounded-full ${on ? 'animate-pulse bg-emerald-500' : 'bg-stone-300'}`} aria-hidden />
        <div>
          <p className="text-xl font-extrabold text-amh-navy">
            {pending === null ? 'A verificar pedidos…' : on ? `${pending} pedido${pending > 1 ? 's' : ''} novo${pending > 1 ? 's' : ''} por tratar` : 'Sem pedidos novos'}
          </p>
          {latest && <p className="text-sm font-semibold text-emerald-900">Último: {latest}</p>}
        </div>
      </div>
      {typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default' && (
        <button type="button" onClick={() => Notification.requestPermission()} className="inline-flex items-center gap-1.5 rounded-full bg-amh-navy px-4 py-2 text-xs font-bold text-white">
          <BellRing className="h-4 w-4" /> Avisar-me neste ecrã
        </button>
      )}
    </div>
  );
}
