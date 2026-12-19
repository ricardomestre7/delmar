'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Leaf,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Utensils,
} from 'lucide-react';
import type { CatalogProduct } from '@/lib/catalog-data';
import { formatEur } from '@/lib/catalog-data';
import { hasConfirmedPrice, matchesTolerantSearch } from '@/lib/catalog-quality';
import type { NutritionAreaId, NutritionEntry } from '@/lib/nutrition-store';

interface Props {
  areas: Array<{ id: NutritionAreaId; label: string; shortDesc: string }>;
  entries: NutritionEntry[];
}

function AreaIcon({ id }: { id: NutritionAreaId }) {
  const cls = 'h-5 w-5 text-emerald-700';
  switch (id) {
    case 'informacao-nutricional':
      return <ClipboardList className={cls} />;
    case 'alimentacao-equilibrada':
      return <Leaf className={cls} />;
    case 'conheca-os-alimentos':
      return <BookOpen className={cls} />;
    case 'receitas-saudaveis':
      return <Utensils className={cls} />;
    case 'ingredientes-alergenios':
      return <CheckCircle2 className={cls} />;
    case 'escolhas-inteligentes':
      return <ShoppingBasket className={cls} />;
  }
}

export default function NutritionClient({ areas, entries }: Props) {
  const [selectedArea, setSelectedArea] = useState<'all' | NutritionAreaId>('all');
  const [query, setQuery] = useState('');
  const [catalogItems, setCatalogItems] = useState<CatalogProduct[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/catalog', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d && Array.isArray(d.items)) {
          setCatalogItems(d.items.filter((p: CatalogProduct) => hasConfirmedPrice(p) && p.inStock));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      if (selectedArea !== 'all' && e.area !== selectedArea) return false;
      if (query.trim()) {
        const hay = `${e.title} ${e.summary} ${e.details} ${(e.allergens || []).join(' ')} ${e.relatedCategories.join(' ')}`;
        if (!matchesTolerantSearch(hay, query)) return false;
      }
      return true;
    });
  }, [entries, selectedArea, query]);

  const relatedCatalogProducts = useMemo(() => {
    const activeCats = new Set<string>();
    const activeKeywords: string[] = [];
    for (const e of filteredEntries) {
      e.relatedCategories.forEach((c) => activeCats.add(c));
      e.catalogKeywords.forEach((k) => activeKeywords.push(k));
    }

    return catalogItems
      .filter((p) => {
        if (!hasConfirmedPrice(p) || !p.inStock) return false;
        if (query.trim()) {
          return matchesTolerantSearch(`${p.name} ${p.description} ${p.category} ${p.brand || ''}`, query);
        }
        if (selectedArea === 'all') return true;
        if (activeCats.has(p.category)) return true;
        return activeKeywords.some((kw) => matchesTolerantSearch(`${p.name} ${p.description}`, kw));
      })
      .slice(0, 8);
  }, [catalogItems, filteredEntries, query, selectedArea]);

  return (
    <div className="bg-white text-stone-900">
      {/* Hero verde e branco com fotografia natural de alimentos */}
      <section className="bg-gradient-to-b from-emerald-50/70 to-white py-8 sm:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-sm">
            <div className="relative aspect-[16/7] w-full overflow-hidden bg-emerald-50">
              <img
                src="/images/nutricao-bem-estar-hero.jpg"
                alt="Alimentos naturais frescos: hortaliças, fruta, azeite, pão integral, leguminosas, frutos secos e peixe"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="px-6 py-8 text-center sm:px-10 sm:py-10">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800">
                <Leaf className="h-3.5 w-3.5" />
                Delmar Supermercados · Comunidade &amp; Conhecimento
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-emerald-950 sm:text-5xl">
                Conheça melhor o que consome.
              </h1>
              <p className="mx-auto mt-3 max-w-2xl text-base text-stone-600 sm:text-lg">
                Informação, conhecimento e escolhas conscientes para toda a família.
              </p>
            </div>
          </div>

          {/* 6 áreas temáticas */}
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {areas.map((area) => {
              const active = selectedArea === area.id;
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => setSelectedArea(active ? 'all' : area.id)}
                  className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition ${
                    active
                      ? 'border-emerald-600 bg-emerald-50/70 shadow-sm'
                      : 'border-stone-200 bg-white hover:border-emerald-300'
                  }`}
                >
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50">
                    <AreaIcon id={area.id} />
                  </span>
                  <div>
                    <h2 className="text-sm font-extrabold text-emerald-950">{area.label}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-stone-600">{area.shortDesc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pesquisa e filtros ligados ao catálogo existente */}
      <section className="border-t border-stone-200 bg-emerald-50/35 py-10 sm:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Pesquisar informação nutricional, alergénios, receitas ou alimentos no catálogo..."
                aria-label="Pesquisar conteúdos nutricionais e alimentos"
                className="w-full rounded-xl border border-emerald-200 bg-white py-2.5 pl-10 pr-4 text-sm text-stone-900 outline-none focus:border-emerald-600"
              />
            </div>
            <select
              aria-label="Filtrar por área de nutrição"
              value={selectedArea}
              onChange={(e) => setSelectedArea(e.target.value as 'all' | NutritionAreaId)}
              className="rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-emerald-950 outline-none focus:border-emerald-600"
            >
              <option value="all">Todas as 6 áreas ({entries.length})</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {filteredEntries.map((entry) => {
              const areaLabel = areas.find((a) => a.id === entry.area)?.label || entry.area;
              return (
                <article
                  key={entry.id}
                  className="flex flex-col justify-between rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm"
                >
                  <div>
                    <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                      {areaLabel}
                    </span>
                    <h3 className="mt-3 text-lg font-extrabold text-emerald-950">{entry.title}</h3>
                    <p className="mt-2 text-sm font-medium leading-relaxed text-stone-700">{entry.summary}</p>
                    <p className="mt-2 text-xs leading-relaxed text-stone-600">{entry.details}</p>

                    {entry.allergens && entry.allergens.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {entry.allergens.map((al) => (
                          <span
                            key={al}
                            className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900"
                          >
                            {al}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <p className="mt-4 border-t border-stone-100 pt-3 text-[11px] text-stone-500">
                    Fonte verificada: {entry.sourceNote}
                  </p>
                </article>
              );
            })}
          </div>

          {/* Produtos do catálogo Delmar associados (sem duplicar base de dados) */}
          <div className="mt-12 border-t border-emerald-200/70 pt-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-extrabold text-emerald-950">
                  Produtos relacionados no catálogo Delmar
                </h2>
                <p className="text-xs text-stone-600">
                  Ligação direta ao catálogo comercial existente, sem duplicação de dados.
                </p>
              </div>
              <Link
                href="/catalogo"
                className="rounded-full bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
              >
                Ver catálogo completo
              </Link>
            </div>

            {loadingCatalog ? (
              <p className="mt-4 text-sm text-stone-500">A associar produtos do catálogo…</p>
            ) : relatedCatalogProducts.length === 0 ? (
              <p className="mt-4 text-sm text-stone-600">
                Nenhum produto com fotografia válida associado a este filtro neste momento.
              </p>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {relatedCatalogProducts.map((p) => (
                  <article
                    key={p.id}
                    className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
                  >
                    <div>
                      <div className="flex aspect-square items-center justify-center rounded-xl bg-stone-50 p-3">
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          loading="lazy"
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <p className="mt-2.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        {p.brand} · {p.category}
                      </p>
                      <h3 className="mt-1 line-clamp-2 text-sm font-bold text-stone-900">{p.name}</h3>
                    </div>
                    <p className="mt-3 text-sm font-extrabold text-emerald-950">
                      {hasConfirmedPrice(p) ? formatEur(p.price) : 'Preço a confirmar'}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="mt-10 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-white p-4 text-xs text-stone-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <p>
              <strong>Nota legal (Regulamento UE n.º 1169/2011 e n.º 1924/2006):</strong> Os conteúdos desta página têm caráter estritamente informativo e educativo sobre alimentação, leitura de rótulos e alergénios. Não atribuem propriedades preventivas, curativas ou terapêuticas aos alimentos nem substituem orientação médica ou nutricional individual.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
