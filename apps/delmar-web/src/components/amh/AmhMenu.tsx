'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Leaf, MapPin, Menu, Phone, ShoppingBasket, X } from 'lucide-react';
import { NAV_ITEMS, STORE_PROFILE } from '@/lib/store-data';
import { useCart } from '@/components/CartContext';

export function AmhMenu() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { totalCount, openDrawer } = useCart();

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
      {/* Barra superior de proximidade */}
      <div className="bg-amh-navy text-xs text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
            <span className="inline-flex min-w-0 items-start gap-1.5 text-amh-cream">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-amh-red" />
              {STORE_PROFILE.address}, {STORE_PROFILE.locality} ({STORE_PROFILE.city})
            </span>
            <span className="hidden items-center gap-1.5 text-stone-300 md:inline-flex">
              <Phone className="h-3.5 w-3.5 text-amh-red" />
              {STORE_PROFILE.phoneFormatted}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link href="/painel" className="text-stone-300 transition hover:text-white">
              Painel da Loja
            </Link>
            <a
              href={STORE_PROFILE.facebookPhotosUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-amh-cream transition hover:text-white"
            >
              Fotos & Novidades (Facebook)
            </a>
          </div>
        </div>
      </div>

      {/* Navegação principal (c/amh_Menu) */}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3.5 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-w-0 shrink-0 items-center gap-3">
          <img src="/images/delmar-logo-novo.webp" alt="Delmar Supermercados" width={1919} height={820} className="h-auto w-32 shrink-0 rounded-xl bg-amh-cream object-contain sm:w-52" />

        </Link>

        <nav aria-label="Navegação principal" className="order-last hidden w-full flex-wrap items-center justify-center gap-x-2 gap-y-2 border-t border-stone-200 pt-3 lg:flex">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const isNutrition = item.href === '/nutricao-bem-estar';
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold transition ${
                  active
                    ? isNutrition
                      ? 'bg-emerald-700 text-white'
                      : 'bg-amh-cream text-amh-red'
                    : isNutrition
                      ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'text-amh-slate hover:bg-stone-100 hover:text-amh-navy'
                }`}
              >
                {isNutrition && <Leaf className="h-3.5 w-3.5" aria-hidden="true" />}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={openDrawer}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-amh-red px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-amh-red-deep"
          >
            <ShoppingBasket className="h-4 w-4" />
            <span className="hidden sm:inline">Encomendar</span>
            <span className="inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-white px-1.5 text-xs font-extrabold text-amh-red">
              {totalCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-xl border border-stone-200 p-2 text-amh-navy lg:hidden"
            aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={mobileOpen}
            aria-controls="menu-mobile"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Menu Mobile */}
      {mobileOpen && (
        <div className="border-t border-stone-200 bg-white px-4 py-4 xl:hidden">
          <nav id="menu-mobile" aria-label="Navegação móvel" className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${
                    active ? 'bg-amh-cream text-amh-red' : 'text-amh-navy hover:bg-stone-100'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/encomendar"
              onClick={() => setMobileOpen(false)}
              className="mt-2 rounded-xl bg-amh-navy px-4 py-2.5 text-center text-sm font-semibold text-white"
            >
              Acompanhar Encomenda
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}


