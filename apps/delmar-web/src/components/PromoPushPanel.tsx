'use client';

import { useCallback, useEffect, useState } from 'react';
import { Megaphone } from 'lucide-react';

type Entry = { sentAt: string; title: string; body: string; by: string; delivered: number; removed: number; failed: number };

/** Envio de promoções e descontos para o telemóvel dos clientes inscritos. */
export default function PromoPushPanel({ canSend }: { canSend: boolean }) {
  const [subscribers, setSubscribers] = useState<number | null>(null);
  const [history, setHistory] = useState<Entry[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [url, setUrl] = useState('/folhetos');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const r = await fetch('/api/push/send', { cache: 'no-store' });
    if (r.ok) { const d = await r.json(); setSubscribers(d.subscribers); setHistory(d.history); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!window.confirm(`Enviar «${title}» a ${subscribers ?? 0} cliente(s)?`)) return;
    setBusy(true); setErr(''); setMsg('');
    try {
      const r = await fetch('/api/push/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, body, url }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Envio não concluído.');
      setMsg(`Enviada a ${d.sent.delivered} cliente(s).`);
      setTitle(''); setBody('');
      await load();
    } catch (e) { setErr(e instanceof Error ? e.message : 'Falha de comunicação.'); }
    finally { setBusy(false); }
  }

  const input = 'w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:border-amh-red focus:outline-none';

  return (
    <section className="mt-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2">
        <Megaphone className="h-5 w-5 text-amh-red" />
        <h2 className="text-lg font-extrabold text-amh-navy">Promoções no telemóvel dos clientes</h2>
      </div>
      <p className="mt-1 text-sm text-amh-slate">
        Clientes inscritos: <strong>{subscribers ?? '—'}</strong>. A notificação chega a quem instalou a app e aceitou receber promoções.
      </p>
      {canSend && (
        <form onSubmit={send} className="mt-4 space-y-2">
          <input className={input} placeholder="Título (ex.: Fruta da época -20%)" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} maxLength={60} />
          <textarea className={input} rows={2} placeholder="Mensagem (até 180 caracteres)" value={body} onChange={(e) => setBody(e.target.value)} required minLength={3} maxLength={180} />
          <select className={input} value={url} onChange={(e) => setUrl(e.target.value)}>
            <option value="/folhetos">Abrir: Folhetos</option>
            <option value="/catalogo">Abrir: Catálogo</option>
            <option value="/novidades">Abrir: Novidades</option>
            <option value="/">Abrir: Página inicial</option>
          </select>
          <button type="submit" disabled={busy} className="rounded-full bg-amh-red px-5 py-2 text-xs font-bold text-white disabled:opacity-50">{busy ? 'A enviar...' : 'Enviar promoção'}</button>
        </form>
      )}
      {msg && <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{msg}</p>}
      {err && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-amh-red">{err}</p>}
      {history.length > 0 && (
        <ul className="mt-4 space-y-1 text-xs text-stone-600">
          {history.slice(0, 5).map((h) => (
            <li key={h.sentAt}>{new Date(h.sentAt).toLocaleString('pt-PT')} · <strong>{h.title}</strong> · por {h.by} · {h.delivered} entregues</li>
          ))}
        </ul>
      )}
    </section>
  );
}
