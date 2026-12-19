'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Leaf, Plus, Save } from 'lucide-react';
import type { NutritionAreaId, NutritionEntry } from '@/lib/nutrition-store';

export default function NutritionAdminPanel() {
  const [areas, setAreas] = useState<Array<{ id: NutritionAreaId; label: string }>>([]);
  const [entries, setEntries] = useState<NutritionEntry[]>([]);
  const [title, setTitle] = useState('');
  const [area, setArea] = useState<NutritionAreaId>('informacao-nutricional');
  const [summary, setSummary] = useState('');
  const [details, setDetails] = useState('');
  const [sourceNote, setSourceNote] = useState('');
  const [validated, setValidated] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch('/api/nutricao?all=1', { cache: 'no-store' });
    if (!r.ok) return;
    const d = await r.json();
    if (Array.isArray(d.areas)) setAreas(d.areas);
    if (Array.isArray(d.entries)) setEntries(d.entries);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitNew(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setMsg(null);
    try {
      const r = await fetch('/api/nutricao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          area,
          title,
          summary,
          details,
          sourceNote: sourceNote || 'Regulamento (UE) n.º 1169/2011 / DGS',
          validated,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Erro ao publicar.');
      setTitle('');
      setSummary('');
      setDetails('');
      setSourceNote('');
      setMsg(`Conteúdo "${d.entry.title}" guardado.`);
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Erro ao guardar.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleValidated(entry: NutritionEntry) {
    await fetch('/api/nutricao', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...entry, validated: !entry.validated }),
    });
    await load();
  }

  return (
    <section className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2.5">
        <Leaf className="h-5 w-5 text-emerald-700" />
        <div>
          <h2 className="text-lg font-extrabold text-emerald-950">Gestão de Nutrição &amp; Bem-estar</h2>
          <p className="text-xs text-stone-500">
            Publique, edite e valide conteúdos educativos (conformidade europeia, sem alegações curativas).
          </p>
        </div>
      </div>

      <form onSubmit={submitNew} className="mt-4 grid gap-3 sm:grid-cols-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título do conteúdo ou receita saudável"
          className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
          required
        />
        <select
          value={area}
          onChange={(e) => setArea(e.target.value as NutritionAreaId)}
          className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
        >
          {areas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Resumo objetivo (sem alegações médicas)"
          className="rounded-xl border border-stone-300 px-3 py-2 text-xs sm:col-span-2"
        />
        <textarea
          rows={2}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Detalhes verificados / ingredientes / modo de leitura"
          className="rounded-xl border border-stone-300 px-3 py-2 text-xs sm:col-span-2"
        />
        <input
          type="text"
          value={sourceNote}
          onChange={(e) => setSourceNote(e.target.value)}
          placeholder="Fonte verificada (ex.: Reg. UE 1169/2011, INSA, DGS)"
          className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
        />
        <label className="flex items-center gap-2 text-xs font-semibold text-stone-700">
          <input
            type="checkbox"
            checked={validated}
            onChange={(e) => setValidated(e.target.checked)}
            className="h-4 w-4 accent-emerald-700"
          />
          Validado para publicação imediata
        </label>
        <div className="flex items-center gap-3 sm:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {saving ? 'A guardar…' : 'Publicar / Guardar conteúdo'}
          </button>
          {msg && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              {msg}
            </span>
          )}
        </div>
      </form>

      <div className="mt-5 space-y-2">
        {entries.map((entry) => (
          <div
            key={entry.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 px-3.5 py-2.5 text-xs"
          >
            <div>
              <p className="font-bold text-emerald-950">{entry.title}</p>
              <p className="text-[11px] text-stone-500">{entry.sourceNote}</p>
            </div>
            <button
              type="button"
              onClick={() => void toggleValidated(entry)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-bold ${
                entry.validated ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'
              }`}
            >
              <Save className="h-3 w-3" />
              {entry.validated ? 'Validado (Público)' : 'Rascunho (Validar)'}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
