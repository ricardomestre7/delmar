'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Apple,
  Bath,
  Beef,
  Croissant,
  Eye,
  Fish,
  LayoutGrid,
  Milk,
  Package,
  Plus,
  Search,
  ShoppingBasket,
  Snowflake,
  Sparkles,
  UtensilsCrossed,
  Wine,
  X,
} from 'lucide-react';
import { CatalogProduct, formatEur } from '@/lib/catalog-data';
import {
  CANONICAL_CATEGORIES,
  filterPublicCatalog,
  hasConfirmedPrice,
  normalizeCatalogProduct,
} from '@/lib/catalog-quality';
import { useCart } from '@/components/CartContext';

interface CatalogClientProps {
  initialFilterOwnBrand?: boolean;
  initialFilterFlyer?: boolean;
}

type SortMode = 'default' | 'name-asc' | 'price-asc' | 'price-desc';

function CategoryIcon({ category }: { category: string }) {
  const cls = 'h-5 w-5 text-amh-red';
  switch (category) {
    case 'Frutas e legumes':
      return <Apple className={cls} />;
    case 'Padaria e pastelaria':
      return <Croissant className={cls} />;
    case 'Mercearia':
      return <ShoppingBasket className={cls} />;
    case 'Leite e laticínios':
      return <Milk className={cls} />;
    case 'Charcutaria':
      return <UtensilsCrossed className={cls} />;
    case 'Carnes':
      return <Beef className={cls} />;
    case 'Peixaria':
      return <Fish className={cls} />;
    case 'Congelados':
      return <Snowflake className={cls} />;
    case 'Bebidas':
      return <Wine className={cls} />;
    case 'Higiene pessoal':
      return <Bath className={cls} />;
    case 'Limpeza e cuidado do lar':
      return <Sparkles className={cls} />;
    default:
      return <Package className={cls} />;
  }
}

export function CatalogClient({
  initialFilterOwnBrand = false,
  initialFilterFlyer = false,
}: CatalogClientProps) {
  const { addItem } = useCart();
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [selectedBrand, setSelectedBrand] = useState<string>('Todas');
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [query, setQuery] = useState('');
  const [onlyOwnBrand, setOnlyOwnBrand] = useState(initialFilterOwnBrand);
  const [onlyFlyer, setOnlyFlyer] = useState(initialFilterFlyer);
  const [detailProduct, setDetailProduct] = useState<CatalogProduct | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/api/catalog?preview=1', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (data && Array.isArray(data.items)) {
          setProducts(filterPublicCatalog(data.items.map(normalizeCatalogProduct)));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleBase = useMemo(
    () => products.filter((p) => !brokenIds[p.id]),
    [products, brokenIds]
  );

  // Apenas categorias efetivamente representadas no catálogo com imagem válida
  const activeCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of visibleBase) {
      counts.set(p.category, (counts.get(p.category) || 0) + 1);
    }
    return CANONICAL_CATEGORIES.filter((c) => (counts.get(c) || 0) > 0).map((c) => ({
      name: c,
      count: counts.get(c) || 0,
    }));
  }, [visibleBase]);

  const activeBrands = useMemo(() => {
    const set = new Set<string>();
    for (const p of visibleBase) {
      if (p.brand) set.add(p.brand);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'));
  }, [visibleBase]);

  const filtered = useMemo(() => {
    const list = visibleBase.filter((p) => {
      if (selectedCategory !== 'Todas' && p.category !== selectedCategory) return false;
      if (selectedBrand !== 'Todas' && (p.brand || '') !== selectedBrand) return false;
      if (onlyOwnBrand && !p.isOwnBrand) return false;
      if (onlyFlyer && !p.isFlyerOffer) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const text = `${p.name} ${p.description} ${p.category} ${p.sku} ${p.brand || ''} ${p.ean || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });

    if (sortMode === 'name-asc') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name, 'pt'));
    }
    if (sortMode === 'price-asc') {
      return [...list].sort((a, b) => {
        const pa = hasConfirmedPrice(a) ? a.price : Number.POSITIVE_INFINITY;
        const pb = hasConfirmedPrice(b) ? b.price : Number.POSITIVE_INFINITY;
        return pa - pb;
      });
    }
    if (sortMode === 'price-desc') {
      return [...list].sort((a, b) => {
        const pa = hasConfirmedPrice(a) ? a.price : -1;
        const pb = hasConfirmedPrice(b) ? b.price : -1;
        return pb - pa;
      });
    }
    return list;
  }, [visibleBase, selectedCategory, selectedBrand, onlyOwnBrand, onlyFlyer, query, sortMode]);

  return (
    <div>
      {/* Secção de título e cards uniformes de categorias (separada do menu institucional) */}
      <div className="border-t border-stone-200 pt-8 text-center">
        <h2 className="text-2xl font-extrabold tracking-tight text-amh-navy sm:text-3xl">
          Conheça a variedade do Delmar Supermercados
        </h2>
        <p className="mt-2 text-sm text-amh-slate sm:text-base">
          Qualidade, proximidade e variedade para o seu dia a dia.
        </p>

        {activeCategories.length > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            <button
              type="button"
              onClick={() => setSelectedCategory('Todas')}
              className={`flex h-24 flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-center transition ${
                selectedCategory === 'Todas'
                  ? 'border-amh-red bg-amh-cream/70 text-amh-navy shadow-sm'
                  : 'border-stone-200 bg-white text-amh-slate hover:border-amh-red/40'
              }`}
            >
              <LayoutGrid className="h-5 w-5 text-amh-red" />
              <span className="text-xs font-bold leading-tight">Todas ({visibleBase.length})</span>
            </button>
            {activeCategories.map((cat) => (
              <button
                key={cat.name}
                type="button"
                onClick={() => setSelectedCategory(cat.name)}
                className={`flex h-24 flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-center transition ${
                  selectedCategory === cat.name
                    ? 'border-amh-red bg-amh-cream/70 text-amh-navy shadow-sm'
                    : 'border-stone-200 bg-white text-amh-slate hover:border-amh-red/40'
                }`}
              >
                <CategoryIcon category={cat.name} />
                <span className="line-clamp-2 text-xs font-bold leading-tight">
                  {cat.name}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Filtros de pesquisa, categoria, marca e ordenação */}
      <div className="mt-7 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar produtos..."
            aria-label="Pesquisar produtos"
            className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-4 text-sm text-amh-navy outline-none focus:border-amh-red"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filtrar por categoria"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-amh-navy outline-none focus:border-amh-red"
          >
            <option value="Todas">Todas as categorias</option>
            {activeCategories.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name} ({c.count})
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por marca"
            value={selectedBrand}
            onChange={(e) => setSelectedBrand(e.target.value)}
            className="rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-amh-navy outline-none focus:border-amh-red"
          >
            <option value="Todas">Todas as marcas</option>
            {activeBrands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            aria-label="Ordenar produtos"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-amh-navy outline-none focus:border-amh-red"
          >
            <option value="default">Ordenar: Padrão</option>
            <option value="name-asc">Nome (A–Z)</option>
            <option value="price-asc">Preço (menor–maior)</option>
            <option value="price-desc">Preço (maior–menor)</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyOwnBrand((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
              onlyOwnBrand
                ? 'bg-amh-purple text-white'
                : 'border border-stone-300 bg-white text-amh-navy'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Marca Própria
          </button>

          <button
            type="button"
            onClick={() => setOnlyFlyer((v) => !v)}
            className={`rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
              onlyFlyer
                ? 'bg-amh-red text-white'
                : 'border border-stone-300 bg-white text-amh-navy'
            }`}
          >
            Folheto
          </button>
        </div>
      </div>

      {/* Linha divisória elegante abaixo dos filtros */}
      <div className="my-6 h-px w-full bg-gradient-to-r from-amh-red/40 via-stone-200 to-transparent" />

      <div className="mb-5 flex items-center justify-between">
        <h3 className="text-lg font-extrabold text-amh-navy">Os nossos produtos</h3>
        <span className="text-xs font-semibold text-stone-500">
          {loading ? 'A carregar catálogo...' : `${filtered.length} produto(s) com fotografia válida`}
        </span>
      </div>

      {/* Grelha responsiva padronizada (4 desktop amplo / 3 desktop / 2 tablet / 1 móvel) */}
      {!loading && filtered.length === 0 ? (
        <div className="rounded-3xl border border-stone-200 bg-white p-10 text-center">
          <p className="font-bold text-amh-navy">Nenhum produto com fotografia válida encontrado para este filtro.</p>
          <p className="mt-1 text-sm text-amh-slate">
            Experimente limpar a pesquisa ou selecionar outra categoria ou marca.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((product) => {
            const priced = hasConfirmedPrice(product);
            return (
              <article
                key={product.id}
                className="flex h-full flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-amh-red/40 hover:shadow-md"
              >
                <div>
                  <div className="aspect-square w-full overflow-hidden rounded-xl bg-stone-50 p-4 flex items-center justify-center">
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                      onError={() => {
                        setBrokenIds((prev) => ({ ...prev, [product.id]: true }));
                      }}
                    />
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-bold uppercase tracking-wider text-amh-red">
                      {product.brand || 'Delmar Seleção'}
                    </span>
                    <span className="truncate rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                      {product.category}
                    </span>
                  </div>

                  <h4 className="mt-2 line-clamp-2 min-h-[2.75rem] text-sm font-extrabold leading-snug text-amh-navy">
                    {product.name}
                  </h4>

                  <p className="mt-1 truncate text-[11px] text-stone-500">
                    {product.unit} · Ref. {product.sku}
                  </p>

                  <p className="mt-1.5 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-amh-slate">
                    {product.description}
                  </p>
                </div>

                <div className="mt-4 flex items-end justify-between gap-2 border-t border-stone-100 pt-3.5">
                  <div>
                    <p className={`font-extrabold ${priced ? 'text-lg text-amh-navy' : 'text-xs text-amber-800'}`}>
                      {priced ? formatEur(product.price) : 'Preço a confirmar'}
                    </p>
                    {priced && (
                      <p className="text-[11px] text-stone-500">por {product.unit}</p>
                    )}
                  </div>

                  {priced ? (
                    <button
                      type="button"
                      onClick={() => addItem(product, 1)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amh-red px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amh-red-deep"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Adicionar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDetailProduct(product)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-amh-navy transition hover:border-amh-red hover:text-amh-red"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Ver produto
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal de detalhe do produto (descrição completa, marca, EAN e disponibilidade) */}
      {detailProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={detailProduct.name}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amh-red">
                  {detailProduct.brand} · {detailProduct.category}
                </span>
                <h3 className="mt-1 text-xl font-extrabold text-amh-navy">{detailProduct.name}</h3>
              </div>
              <button
                type="button"
                aria-label="Fechar detalhes"
                onClick={() => setDetailProduct(null)}
                className="rounded-full border border-stone-200 p-2 text-stone-600 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex aspect-square max-h-64 w-full items-center justify-center rounded-2xl bg-stone-50 p-4">
              <img
                src={detailProduct.imageUrl}
                alt={detailProduct.name}
                className="h-full w-full object-contain"
              />
            </div>

            <p className="mt-4 text-sm leading-relaxed text-amh-slate">{detailProduct.description}</p>

            <dl className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-stone-50 p-3.5 text-xs">
              <div>
                <dt className="font-semibold text-stone-500">Quantidade / Unidade</dt>
                <dd className="font-bold text-amh-navy">{detailProduct.unit}</dd>
              </div>
              <div>
                <dt className="font-semibold text-stone-500">Referência</dt>
                <dd className="font-bold text-amh-navy">{detailProduct.sku}</dd>
              </div>
              {detailProduct.ean && (
                <div>
                  <dt className="font-semibold text-stone-500">EAN/GTIN</dt>
                  <dd className="font-bold text-amh-navy">{detailProduct.ean}</dd>
                </div>
              )}
              <div>
                <dt className="font-semibold text-stone-500">Preço</dt>
                <dd className="font-bold text-amber-800">
                  {hasConfirmedPrice(detailProduct) ? formatEur(detailProduct.price) : 'Preço a confirmar na loja'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
