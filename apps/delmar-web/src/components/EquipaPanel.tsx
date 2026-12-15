'use client';

import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, UserPlus, Users } from 'lucide-react';

type Mod = { id: string; name: string; username: string; active: boolean; createdAt: string };

/** Equipa da loja: o encarregado acrescenta e gere as moderadoras. */
export default function EquipaPanel() {
  const [mods, setMods] = useState<Mod[]>([]);
  const [max, setMax] = useState(20);
  const [support, setSupport] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const r = await fetch('/api/internal/staff', { cache: 'no-store' });
    const d = await r.json();
    if (r.ok) { setMods(d.moderators); setMax(d.max); setSupport(Boolean(d.supportAccess)); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function call(method: string, body?: unknown, query = '') {
    setBusy(true); setErr(''); setMsg('');
    try {
      const r = await fetch('/api/internal/staff' + query, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Pedido não concluído.');
      await load();
      return true;
    } catch (e) { setErr(e instanceof Error ? e.message : 'Falha de comunicação.'); return false; }
    finally { setBusy(false); }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (await call('POST', { name, username, password })) {
      setMsg(`Moderadora criada. Entregue-lhe o utilizador «${username.trim().toLowerCase()}» e a senha.`);
      setName(''); setUsername(''); setPassword('');
    }
  }

  async function newPassword(m: Mod) {
    const pw = window.prompt(`Nova senha para ${m.name} (mínimo 12 caracteres):`);
    if (pw && (await call('PATCH', { id: m.id, password: pw }))) setMsg(`Senha de ${m.name} alterada.`);
  }

  const input = 'w-full rounded-xl border border-stone-200 px-3 py-2 text-sm focus:border-amh-red focus:outline-none';

  return (
    <section className="mt-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2">
        <Users className="h-5 w-5 text-amh-red" />
        <h2 className="text-lg font-extrabold text-amh-navy">Equipa da loja</h2>
      </div>
      <p className="mt-1 text-sm text-amh-slate">
        O encarregado tem acesso total. As moderadoras gerem encomendas, catálogo, promoções e o chat da equipa,
        sem acesso aos resultados económicos nem à gestão da equipa. Máximo {max}.
      </p>

      <ul className="mt-4 divide-y divide-stone-100 rounded-2xl border border-stone-100">
        {mods.length === 0 && <li className="p-3 text-sm text-stone-500">Ainda não há moderadoras.</li>}
        {mods.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
            <span>
              <strong className="text-amh-navy">{m.name}</strong> · {m.username}{' '}
              <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${m.active ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'}`}>
                {m.active ? 'Ativa' : 'Suspensa'}
              </span>
            </span>
            <span className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => call('PATCH', { id: m.id, active: !m.active })} className="rounded-full border border-stone-200 px-3 py-1 text-xs font-bold">{m.active ? 'Suspender' : 'Reativar'}</button>
              <button type="button" disabled={busy} onClick={() => newPassword(m)} className="rounded-full border border-stone-200 px-3 py-1 text-xs font-bold">Nova senha</button>
              <button type="button" disabled={busy} onClick={() => { if (window.confirm(`Remover ${m.name} da equipa?`)) call('DELETE', undefined, '?id=' + encodeURIComponent(m.id)); }} className="rounded-full border border-red-200 px-3 py-1 text-xs font-bold text-amh-red">Remover</button>
            </span>
          </li>
        ))}
      </ul>

      <form onSubmit={add} className="mt-4 grid gap-2 sm:grid-cols-4">
        <input className={input} placeholder="Nome (ex.: Alice)" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
        <input className={input} placeholder="Utilizador (ex.: alice)" value={username} onChange={(e) => setUsername(e.target.value)} required pattern="[A-Za-z0-9._-]{3,40}" autoCapitalize="none" />
        <input className={input} type="password" placeholder="Senha (mín. 12)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={12} autoComplete="new-password" />
        <button type="submit" disabled={busy || mods.length >= max} className="inline-flex items-center justify-center gap-1.5 rounded-full bg-amh-red px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
          <UserPlus className="h-4 w-4" /> Acrescentar moderadora
        </button>
      </form>
      {msg && <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{msg}</p>}
      {err && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-amh-red">{err}</p>}

      <p className="mt-4 flex items-start gap-2 rounded-xl bg-stone-50 p-3 text-xs text-stone-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amh-navy" />
        {support
          ? 'Suporte técnico CylinderMargin ativo durante a fase de testes: faz ajustes técnicos ao catálogo e ao sistema, sem acesso aos resultados económicos, às encomendas dos clientes nem ao chat da equipa.'
          : 'Suporte técnico CylinderMargin desligado.'}
      </p>
    </section>
  );
}
