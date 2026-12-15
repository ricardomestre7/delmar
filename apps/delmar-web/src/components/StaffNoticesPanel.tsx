'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCheck, Send, Siren } from 'lucide-react';

type Notice = { id: string; to: string; toName: string; text: string; urgent: boolean; from: string; createdAt: string; readBy: Array<{ id: string; name: string; at: string }> };
type Mod = { id: string; name: string; active: boolean };

/**
 * Avisos internos. Encarregado: escreve para uma funcionária ou para todas e vê quem leu.
 * Moderadora: recebe em destaque, com sinal sonoro, e toca em «Li» para confirmar.
 */
export default function StaffNoticesPanel({ role }: { role: 'encarregado' | 'moderador' }) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [me, setMe] = useState('');
  const [mods, setMods] = useState<Mod[]>([]);
  const [to, setTo] = useState('todos');
  const [text, setText] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const seen = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    const r = await fetch('/api/internal/avisos', { cache: 'no-store' });
    if (!r.ok) return;
    const d = await r.json();
    setNotices(d.notices); setMe(d.me);
    if (role === 'moderador') {
      const ids = new Set<string>(d.notices.map((n: Notice) => n.id));
      if (seen.current && d.notices.some((n: Notice) => !seen.current!.has(n.id))) {
        try {
          const ctx = new AudioContext(); const o = ctx.createOscillator(); const g = ctx.createGain();
          o.frequency.value = 660; g.gain.value = 0.15; o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.3);
          if (Notification.permission === 'granted') new Notification('Aviso do encarregado', { body: d.notices[0].text, icon: '/icons/icon-192.png' });
        } catch { /* sem som */ }
      }
      seen.current = ids;
    }
  }, [role]);

  useEffect(() => {
    load();
    const t = setInterval(load, 20000);
    if (role === 'encarregado') fetch('/api/internal/staff', { cache: 'no-store' }).then((r) => r.json()).then((d) => setMods((d.moderators || []).filter((m: Mod) => m.active))).catch(() => undefined);
    return () => clearInterval(t);
  }, [load, role]);

  async function send(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await fetch('/api/internal/avisos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to, text, urgent }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Aviso não enviado.');
      setText(''); setUrgent(false); await load();
    } catch (e) { setErr(e instanceof Error ? e.message : 'Falha de comunicação.'); }
    finally { setBusy(false); }
  }

  async function read(id: string) {
    await fetch('/api/internal/avisos', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    await load();
  }

  const input = 'w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:border-amh-red focus:outline-none';
  const unread = role === 'moderador' ? notices.filter((n) => !n.readBy.some((r) => r.id === me)) : [];

  return (
    <section className={`mt-6 rounded-3xl border p-6 shadow-sm ${unread.length ? 'border-amber-300 bg-amber-50' : 'border-stone-200 bg-white'}`}>
      <div className="flex items-center gap-2">
        <Siren className="h-5 w-5 text-amh-red" />
        <h2 className="text-lg font-extrabold text-amh-navy">
          {role === 'encarregado' ? 'Avisos à equipa' : unread.length ? `${unread.length} aviso${unread.length > 1 ? 's' : ''} por ler` : 'Avisos do encarregado'}
        </h2>
      </div>

      {role === 'encarregado' && (
        <form onSubmit={send} className="mt-4 space-y-2">
          <select className={input} value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="todos">Para: toda a equipa</option>
            {mods.map((m) => <option key={m.id} value={m.id}>Para: {m.name}</option>)}
          </select>
          <textarea className={input} rows={2} placeholder="Escreva o aviso (ex.: Reforçar a padaria às 17h)" value={text} onChange={(e) => setText(e.target.value)} required minLength={2} maxLength={500} />
          <label className="flex items-center gap-2 text-sm text-amh-slate"><input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="h-4 w-4 accent-amh-red" /> Urgente</label>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-full bg-amh-red px-5 py-2 text-xs font-bold text-white disabled:opacity-50"><Send className="h-4 w-4" /> Enviar aviso</button>
          {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-amh-red">{err}</p>}
        </form>
      )}

      <ul className="mt-4 space-y-2">
        {notices.length === 0 && <li className="text-sm text-stone-500">Sem avisos.</li>}
        {notices.slice(0, 15).map((n) => {
          const lida = n.readBy.some((r) => r.id === me);
          return (
            <li key={n.id} className={`rounded-2xl border p-3 text-sm ${n.urgent ? 'border-red-300 bg-red-50' : 'border-stone-200 bg-white'}`}>
              <p className="text-xs font-bold text-amh-slate">
                {n.urgent && <span className="mr-1 rounded-full bg-amh-red px-2 py-0.5 text-white">URGENTE</span>}
                {new Date(n.createdAt).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })} · {role === 'encarregado' ? `Para: ${n.toName}` : n.to === 'todos' ? 'Para toda a equipa' : 'Só para si'}
              </p>
              <p className="mt-1 text-base font-semibold text-amh-navy">{n.text}</p>
              {role === 'encarregado' ? (
                n.readBy.length ? <p className="mt-1 flex items-center gap-1 text-xs text-emerald-800"><CheckCheck className="h-4 w-4" />Lido por: {n.readBy.map((r) => r.name).join(', ')}</p> : <p className="mt-1 text-xs font-semibold text-amber-700">Ainda ninguém leu</p>
              ) : lida ? (
                <p className="mt-1 flex items-center gap-1 text-xs text-emerald-800"><CheckCheck className="h-4 w-4" /> Lido</p>
              ) : (
                <button type="button" onClick={() => read(n.id)} className="mt-2 rounded-full bg-amh-navy px-4 py-1.5 text-xs font-bold text-white">Li o aviso</button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
