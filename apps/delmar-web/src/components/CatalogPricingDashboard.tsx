'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ImageIcon,
  Megaphone,
  Package,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  CatalogProduct,
  PRODUCT_CATEGORIES,
  ProductCategory,
  formatEur,
} from '@/lib/catalog-data';

export default function CatalogPricingDashboard() {
  const [items, setItems] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<'Todas' | ProductCategory>('Todas');
  const [query, setQuery] = useState('');
  const [busySku, setBusySku] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/catalog', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setItems(data.items);
        const drafts: Record<string, string> = {};
        for (const p of data.items as CatalogProduct[]) {
          drafts[p.sku] = p.price.toFixed(2);
        }
        setDraftPrices(drafts);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((p) => {
      if (category !== 'Todas' && p.category !== category) return false;
      if (q && !`${p.name} ${p.sku} ${p.ean || ''} ${p.category}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, category, query]);

  async function patchProduct(payload: Record<string, unknown>, skuLabel: string) {
    setBusySku(skuLabel);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await fetch('/api/catalog/manage', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Erro ao atualizar produto.');
        return;
      }
      if (data.item) {
        const updated = data.item as CatalogProduct;
        setItems((prev) => prev.map((p) => (p.sku === updated.sku ? updated : p)));
        setDraftPrices((prev) => ({ ...prev, [updated.sku]: updated.price.toFixed(2) }));
        setFeedback(`Atualizado: ${updated.name} → ${formatEur(updated.price)}`);
      }
    } finally {
      setBusySku(null);
    }
  }

  async function handleBulk(opts: { deltaCents?: number; percent?: number }) {
    setBulkBusy(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await fetch('/api/catalog/manage', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'bulk', category, ...opts }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Erro no ajuste em lote.');
        return;
      }
      await loadCatalog();
      setFeedback(`Ajuste em lote aplicado (${category}): ${data.updated} artigo(s) atualizado(s).`);
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleOpenFoodFacts(mode: 'import_amanhecer' | 'enrich') {
    setSyncBusy(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await fetch('/api/sync/openfoodfacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Falha ao consultar Open Food Facts.');
        return;
      }
      await loadCatalog();
      if (mode === 'import_amanhecer' && data.summary) {
        setFeedback(
          `Amanhecer (Open Food Facts): ${data.summary.added} adicionado(s), ${data.summary.updated} atualizado(s).`,
        );
      } else {
        setFeedback(`Fotos enriquecidas por EAN: ${data.enriched ?? 0} de ${data.checked ?? 0} verificado(s).`);
      }
    } finally {
      setSyncBusy(false);
    }
  }

  return (
    <section className="mb-8 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
            <Sparkles className="h-3.5 w-3.5" />
            Exposição Web &amp; Controlo Decimal (Cêntimos)
          </span>
          <h2 className="mt-2 text-2xl font-extrabold text-amh-navy">
            Catálogo Visual de Preços &amp; Promoções ({filtered.length}/{items.length})
          </h2>
          <p className="mt-1 text-sm text-amh-slate">
            Ajuste cêntimos por produto ou por categoria inteira, promova artigos para o folheto web e puxe fotos reais via Open Food Facts.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={syncBusy}
            onClick={() => handleOpenFoodFacts('import_amanhecer')}
            className="inline-flex items-center gap-1.5 rounded-full bg-amh-navy px-4 py-2 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
            Importar Produtos Amanhecer (Fotos + EAN)
          </button>
          <button
            type="button"
            disabled={syncBusy}
            onClick={() => handleOpenFoodFacts('enrich')}
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-stone-50 px-4 py-2 text-xs font-bold text-amh-navy transition hover:bg-stone-100 disabled:opacity-60"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Completar Fotos por EAN
          </button>
        </div>
      </div>

      {/* Filtros + Barra Decimal em Lote */}
      <div className="mt-5 grid gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-4 lg:grid-cols-[1fr_auto]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar produto, SKU ou EAN..."
              className="w-full rounded-full border border-stone-300 bg-white py-2 pl-9 pr-3 text-xs text-amh-navy outline-none focus:border-amh-red"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as 'Todas' | ProductCategory)}
            aria-label="Categoria para ajuste em lote"
            className="rounded-full border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-amh-navy outline-none"
          >
            <option value="Todas">Todas as categorias</option>
            {PRODUCT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-stone-500">
            Lote ({category}):
          </span>
          {[
            { label: '-10¢', deltaCents: -10 },
            { label: '-5¢', deltaCents: -5 },
            { label: '-1¢', deltaCents: -1 },
            { label: '+1¢', deltaCents: 1 },
            { label: '+5¢', deltaCents: 5 },
            { label: '+10¢', deltaCents: 10 },
          ].map((btn) => (
            <button
              key={btn.label}
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulk({ deltaCents: btn.deltaCents })}
              className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold text-amh-navy transition hover:border-amh-red hover:bg-red-50 disabled:opacity-50"
            >
              {btn.label}
            </button>
          ))}
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => handleBulk({ percent: -5 })}
            className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
          >
            -5%
          </button>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => handleBulk({ percent: 5 })}
            className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
          >
            +5%
          </button>
        </div>
      </div>

      {feedback && (
        <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
          {feedback}
        </p>
      )}
      {errorMsg && (
        <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700">
          {errorMsg}
        </p>
      )}

      {/* Grelha em Mini-Imagens com Preços Abaixo */}
      {loading ? (
        <p className="mt-6 text-sm text-stone-500">A carregar catálogo...</p>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((product) => {
            const busy = busySku === product.sku;
            return (
              <article
                key={product.sku}
                className={`flex flex-col justify-between rounded-2xl border p-3 transition ${
                  product.isFlyerOffer
                    ? 'border-amh-red/60 bg-red-50/30'
                    : 'border-stone-200 bg-white'
                }`}
              >
                {/* Mini Imagem */}
                <div>
                  <div className="relative flex h-24 w-full items-center justify-center overflow-hidden rounded-xl bg-stone-100">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        loading="lazy"
                        className="h-full w-full object-contain p-1.5"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-stone-400">
                        <Package className="h-6 w-6" />
                        <span className="text-[10px] font-semibold">{product.sku}</span>
                      </div>
                    )}
                    {product.isFlyerOffer && (
                      <span className="absolute left-1.5 top-1.5 rounded-full bg-amh-red px-2 py-0.5 text-[10px] font-bold text-white">
                        {product.badge || 'Promoção'}
                      </span>
                    )}
                  </div>

                  <p className="mt-2 line-clamp-2 min-h-[2.25rem] text-xs font-bold leading-snug text-amh-navy">
                    {product.name}
                  </p>
                  <p className="mt-0.5 text-[10px] text-stone-500">
                    {product.category} · {product.unit}
                  </p>
                </div>

                {/* Valor abaixo + Controlo Decimal / Cêntimos + Promover */}
                <div className="mt-2 border-t border-stone-100 pt-2">
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="text-lg font-extrabold text-amh-navy">
                      {formatEur(product.price)}
                    </span>
                    {product.originalPrice && product.originalPrice > product.price && (
                      <span className="text-[11px] text-stone-400 line-through">
                        {formatEur(product.originalPrice)}
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex items-center gap-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => patchProduct({ sku: product.sku, deltaCents: -10 }, product.sku)}
                      className="rounded border border-stone-200 px-1.5 py-1 text-[10px] font-bold text-stone-700 hover:bg-stone-100"
                    >
                      -10¢
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => patchProduct({ sku: product.sku, deltaCents: -1 }, product.sku)}
                      className="rounded border border-stone-200 px-1.5 py-1 text-[10px] font-bold text-stone-700 hover:bg-stone-100"
                    >
                      -1¢
                    </button>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={draftPrices[product.sku] ?? product.price.toFixed(2)}
                      onChange={(e) =>
                        setDraftPrices((prev) => ({ ...prev, [product.sku]: e.target.value }))
                      }
                      aria-label={`Preço decimal de ${product.name}`}
                      className="w-16 rounded border border-stone-300 px-1.5 py-1 text-center text-[11px] font-bold text-amh-navy"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      title="Aplicar preço decimal"
                      onClick={() => {
                        const val = Number(draftPrices[product.sku]);
                        if (Number.isFinite(val) && val > 0) {
                          patchProduct({ sku: product.sku, price: val }, product.sku);
                        }
                      }}
                      className="rounded bg-amh-navy p-1 text-white hover:opacity-90"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => patchProduct({ sku: product.sku, deltaCents: 1 }, product.sku)}
                      className="rounded border border-stone-200 px-1.5 py-1 text-[10px] font-bold text-stone-700 hover:bg-stone-100"
                    >
                      +1¢
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => patchProduct({ sku: product.sku, deltaCents: 10 }, product.sku)}
                      className="rounded border border-stone-200 px-1.5 py-1 text-[10px] font-bold text-stone-700 hover:bg-stone-100"
                    >
                      +10¢
                    </button>
                  </div>

                  <div className="mt-2 flex gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        patchProduct(
                          { sku: product.sku, isFlyerOffer: !product.isFlyerOffer },
                          product.sku,
                        )
                      }
                      className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                        product.isFlyerOffer
                          ? 'bg-amh-red text-white'
                          : 'border border-amh-red/40 bg-white text-amh-red hover:bg-red-50'
                      }`}
                    >
                      <Megaphone className="h-3 w-3" />
                      {product.isFlyerOffer ? 'Em Promoção' : 'Promover'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        patchProduct({ sku: product.sku, inStock: !product.inStock }, product.sku)
                      }
                      className={`rounded-lg px-2 py-1.5 text-[10px] font-bold ${
                        product.inStock
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-stone-200 text-stone-600'
                      }`}
                    >
                      {product.inStock ? 'Stock' : 'Esgot.'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
