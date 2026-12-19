'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, ImageOff, RefreshCw, Save } from 'lucide-react';
import type { CatalogProduct } from '@/lib/catalog-data';
import { CANONICAL_CATEGORIES, type DuplicateGroup } from '@/lib/catalog-quality';

interface AuditPayload {
  summary: {
    total: number;
    withValidImage: number;
    withoutImage: number;
    withoutPrice: number;
    doubtfulCount: number;
    duplicateGroupsCount: number;
    confirmedDelmarCount: number;
    referenceValidationCount: number;
    categoryCounts: Record<string, number>;
  };
  withoutImageItems: CatalogProduct[];
  doubtfulClassificationItems: CatalogProduct[];
  duplicateGroups: DuplicateGroup[];
}

export default function CatalogAuditPanel() {
  const [data, setData] = useState<AuditPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'missing-images' | 'doubtful' | 'duplicates'>('missing-images');
  const [edits, setEdits] = useState<Record<string, { imageUrl: string; price: string; category: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/catalog/audit', { cache: 'no-store' });
      if (!r.ok) return;
      const json = (await r.json()) as AuditPayload;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveItem(item: CatalogProduct) {
    const patch = edits[item.id] || {
      imageUrl: item.imageUrl || '',
      price: String(item.price || 0),
      category: item.category,
    };
    setSavingId(item.id);
    setFeedback(null);
    try {
      const r = await fetch('/api/catalog/audit', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          sku: item.sku,
          imageUrl: patch.imageUrl,
          price: Number(patch.price),
          category: patch.category,
        }),
      });
      const json = await r.json();
      if (!r.ok) throw new Error(json.error || 'Erro ao guardar.');
      setFeedback(`Produto "${item.name}" atualizado sem eliminar registos.`);
      await load();
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : 'Erro ao atualizar.');
    } finally {
      setSavingId(null);
    }
  }

  if (loading && !data) {
    return (
      <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
        <p className="text-sm text-stone-500">A carregar auditoria de qualidade do catálogo…</p>
      </section>
    );
  }

  if (!data) return null;

  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-amh-navy">Qualidade do Catálogo &amp; Auditoria</h2>
          <p className="text-xs text-stone-500">
            Produtos sem imagem ficam ocultos na loja pública, mas preservados aqui para conclusão e republicação.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Atualizar auditoria
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-2xl bg-stone-50 p-3">
          <p className="text-[11px] font-semibold text-stone-500">Total no inventário</p>
          <p className="text-xl font-extrabold text-amh-navy">{data.summary.total}</p>
        </div>
        <div className="rounded-2xl bg-emerald-50 p-3">
          <p className="text-[11px] font-semibold text-emerald-700">Com imagem válida</p>
          <p className="text-xl font-extrabold text-emerald-900">{data.summary.withValidImage}</p>
        </div>
        <div className="rounded-2xl bg-amber-50 p-3">
          <p className="text-[11px] font-semibold text-amber-800">Sem imagem (ocultos)</p>
          <p className="text-xl font-extrabold text-amber-950">{data.summary.withoutImage}</p>
        </div>
        <div className="rounded-2xl bg-stone-50 p-3">
          <p className="text-[11px] font-semibold text-stone-500">Preço a confirmar</p>
          <p className="text-xl font-extrabold text-amh-navy">{data.summary.withoutPrice}</p>
        </div>
        <div className="rounded-2xl bg-indigo-50 p-3">
          <p className="text-[11px] font-semibold text-indigo-700">Grupos duplicidades</p>
          <p className="text-xl font-extrabold text-indigo-950">{data.summary.duplicateGroupsCount}</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2 border-b border-stone-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('missing-images')}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
            tab === 'missing-images' ? 'bg-amh-red text-white' : 'bg-stone-100 text-stone-700'
          }`}
        >
          <ImageOff className="h-3.5 w-3.5" />
          Produtos sem imagem ({data.withoutImageItems.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('doubtful')}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
            tab === 'doubtful' ? 'bg-amber-700 text-white' : 'bg-stone-100 text-stone-700'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          Classificação duvidosa ({data.doubtfulClassificationItems?.length || 0})
        </button>
        <button
          type="button"
          onClick={() => setTab('duplicates')}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
            tab === 'duplicates' ? 'bg-amh-navy text-white' : 'bg-stone-100 text-stone-700'
          }`}
        >
          <Copy className="h-3.5 w-3.5" />
          Duplicidades para revisão ({data.duplicateGroups.length})
        </button>
      </div>

      {feedback && (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          {feedback}
        </div>
      )}

      {tab === 'missing-images' && (
        <div className="mt-4 space-y-3">
          {data.withoutImageItems.length === 0 ? (
            <p className="text-sm text-emerald-700">Todos os produtos possuem fotografia válida.</p>
          ) : (
            data.withoutImageItems.map((item) => {
              const cur = edits[item.id] || {
                imageUrl: item.imageUrl || '',
                price: String(item.price || 0),
                category: item.category,
              };
              return (
                <div
                  key={item.id}
                  className="grid gap-3 rounded-2xl border border-stone-200 p-4 lg:grid-cols-[1.2fr_1.4fr_auto]"
                >
                  <div>
                    <p className="text-xs font-bold text-amh-red">
                      {item.brand || 'Delmar'} · Ref. {item.sku} {item.ean ? `· EAN ${item.ean}` : ''}
                    </p>
                    <p className="font-bold text-amh-navy">{item.name}</p>
                    <p className="text-xs text-stone-500">{item.unit}</p>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      type="url"
                      value={cur.imageUrl}
                      onChange={(e) =>
                        setEdits((prev) => ({ ...prev, [item.id]: { ...cur, imageUrl: e.target.value } }))
                      }
                      placeholder="URL da fotografia (https://...)"
                      className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs sm:col-span-2"
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={cur.price}
                      onChange={(e) =>
                        setEdits((prev) => ({ ...prev, [item.id]: { ...cur, price: e.target.value } }))
                      }
                      placeholder="Preço €"
                      className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs"
                    />
                    <select
                      value={cur.category}
                      onChange={(e) =>
                        setEdits((prev) => ({ ...prev, [item.id]: { ...cur, category: e.target.value } }))
                      }
                      className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs sm:col-span-3"
                    >
                      {CANONICAL_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center">
                    {item.id.startsWith('preview-') ? (
                      <span className="rounded-full bg-stone-100 px-3 py-1.5 text-[11px] font-semibold text-stone-600">
                        Referência externa (importar para editar)
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={savingId === item.id}
                        onClick={() => void saveItem(item)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-amh-navy px-4 py-2 text-xs font-bold text-white hover:bg-amh-red disabled:opacity-50"
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savingId === item.id ? 'A guardar…' : 'Guardar'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'doubtful' && (
        <div className="mt-4 space-y-3">
          {(data.doubtfulClassificationItems || []).length === 0 ? (
            <p className="text-sm text-emerald-700">Nenhum produto com classificação duvidosa.</p>
          ) : (
            data.doubtfulClassificationItems.map((item) => {
              const cur = edits[item.id] || {
                imageUrl: item.imageUrl || '',
                price: String(item.price || 0),
                category: item.category,
              };
              return (
                <div
                  key={item.id}
                  className="grid gap-3 rounded-2xl border border-amber-200 bg-amber-50/40 p-4 lg:grid-cols-[1.2fr_1fr_auto]"
                >
                  <div>
                    <p className="text-xs font-bold text-amber-900">
                      Confiança: {item.confidenceLevel} · {item.classificationReason}
                    </p>
                    <p className="font-bold text-amh-navy">{item.name}</p>
                    <p className="text-xs text-stone-500">Ref. {item.sku} · Atual: {item.category}</p>
                  </div>
                  <select
                    value={cur.category}
                    onChange={(e) =>
                      setEdits((prev) => ({ ...prev, [item.id]: { ...cur, category: e.target.value } }))
                    }
                    className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs"
                  >
                    {CANONICAL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={savingId === item.id}
                    onClick={() => void saveItem(item)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-amh-navy px-4 py-2 text-xs font-bold text-white hover:bg-amh-red disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Fixar categoria
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'duplicates' && (
        <div className="mt-4 space-y-4">
          {data.duplicateGroups.length === 0 ? (
            <p className="text-sm text-emerald-700">Nenhuma duplicidade detetada neste momento.</p>
          ) : (
            data.duplicateGroups.map((g) => (
              <div key={g.key} className="rounded-2xl border border-stone-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-amh-navy">{g.reason}</span>
                  {g.hasContradiction && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                      <AlertTriangle className="h-3 w-3" />
                      Preços/variantes contraditórios — revisão manual obrigatória
                    </span>
                  )}
                </div>
                <ul className="mt-3 space-y-2 text-xs">
                  {g.items.map((item) => (
                    <li
                      key={item.id}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 ${
                        item.id === g.primaryId ? 'bg-emerald-50 font-semibold text-emerald-950' : 'bg-stone-50 text-stone-700'
                      }`}
                    >
                      <span>
                        {item.id === g.primaryId ? '★ Prioritário na montra: ' : ''}
                        {item.name} · Ref. {item.sku} {item.ean ? `· EAN ${item.ean}` : ''}
                      </span>
                      <span>
                        {item.price > 0 ? `${item.price.toFixed(2)} €` : 'Sem preço'} ·{' '}
                        {item.imageUrl ? 'Com imagem' : 'Sem imagem'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
