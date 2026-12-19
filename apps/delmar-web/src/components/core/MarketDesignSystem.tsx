import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

export interface EditorialAction {
  label: string;
  href: string;
  variant?: 'primary' | 'secondary';
}

export interface EditorialHeroProps {
  eyebrow?: string;
  title: string;
  subtitle: string;
  imageSrc: string;
  imageAlt: string;
  primaryAction: EditorialAction;
  secondaryAction?: EditorialAction;
  brandBadge?: string;
  /** Optional accent color token class for eyebrow/badge, defaults to emerald/forest */
  accentClassName?: string;
}

export function EditorialHero({
  eyebrow,
  title,
  subtitle,
  imageSrc,
  imageAlt,
  primaryAction,
  secondaryAction,
  brandBadge,
  accentClassName = 'text-emerald-800 bg-emerald-50 border-emerald-200',
}: EditorialHeroProps) {
  return (
    <section className="relative overflow-hidden bg-[#faf9f6] border-b border-stone-200/80">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-6 space-y-6">
            {(eyebrow || brandBadge) && (
              <div className="flex flex-wrap items-center gap-2.5">
                {eyebrow && (
                  <span
                    className={`inline-flex items-center rounded-full border px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] ${accentClassName}`}
                  >
                    {eyebrow}
                  </span>
                )}
                {brandBadge && (
                  <span className="text-xs font-medium tracking-wide text-stone-500">
                    {brandBadge}
                  </span>
                )}
              </div>
            )}

            <h1 className="font-serif text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]">
              {title}
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-stone-600 sm:text-lg">
              {subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                href={primaryAction.href}
                className="inline-flex items-center justify-center rounded-full bg-stone-900 px-7 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900 focus-visible:ring-offset-2"
              >
                {primaryAction.label}
              </Link>
              {secondaryAction && (
                <Link
                  href={secondaryAction.href}
                  className="inline-flex items-center justify-center rounded-full border border-stone-300 bg-white px-7 py-3.5 text-sm font-semibold text-stone-800 transition hover:border-stone-400 hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400 focus-visible:ring-offset-2"
                >
                  {secondaryAction.label}
                </Link>
              )}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-stone-200/90 bg-stone-100 shadow-lg">
              <Image
                src={imageSrc}
                alt={imageAlt}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export interface FeatureTrioItem {
  title: string;
  description: string;
  href: string;
  ctaLabel: string;
  imageSrc: string;
  imageAlt: string;
  tag?: string;
}

export interface EditorialFeatureTrioProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  items: [FeatureTrioItem, FeatureTrioItem, FeatureTrioItem] | FeatureTrioItem[];
}

export function EditorialFeatureTrio({
  eyebrow,
  title,
  subtitle,
  items,
}: EditorialFeatureTrioProps) {
  return (
    <section className="bg-white py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          {eyebrow && (
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">
              {eyebrow}
            </p>
          )}
          <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-3 text-base leading-relaxed text-stone-600">
              {subtitle}
            </p>
          )}
        </div>

        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {items.map((item) => (
            <Link
              key={item.title}
              href={item.href}
              className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-[#faf9f6] transition hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-md"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100">
                <Image
                  src={item.imageSrc}
                  alt={item.imageAlt}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover transition duration-500 group-hover:scale-[1.03]"
                />
              </div>
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  {item.tag && (
                    <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-800">
                      {item.tag}
                    </span>
                  )}
                  <h3 className="mt-1.5 font-serif text-xl font-semibold text-stone-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600">
                    {item.description}
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-stone-900 group-hover:text-emerald-800">
                  {item.ctaLabel}
                  <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
                    →
                  </span>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export interface EditorialStoryBandProps {
  eyebrow?: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  imageSrc: string;
  imageAlt: string;
  caption?: string;
}

export function EditorialStoryBand({
  eyebrow,
  title,
  body,
  ctaLabel,
  ctaHref,
  imageSrc,
  imageAlt,
  caption,
}: EditorialStoryBandProps) {
  return (
    <section className="border-y border-stone-200/80 bg-[#f5f3ee] py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-stone-200 bg-stone-100 shadow-sm">
              <Image
                src={imageSrc}
                alt={imageAlt}
                fill
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover"
              />
            </div>
            {caption && (
              <p className="mt-2.5 text-xs text-stone-500">{caption}</p>
            )}
          </div>

          <div className="lg:col-span-7 space-y-5">
            {eyebrow && (
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">
                {eyebrow}
              </p>
            )}
            <h2 className="font-serif text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
              {title}
            </h2>
            <p className="max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg">
              {body}
            </p>
            <div className="pt-2">
              <Link
                href={ctaHref}
                className="inline-flex items-center justify-center rounded-full border border-stone-900 bg-stone-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-stone-800"
              >
                {ctaLabel}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export interface QuickAccessCard {
  title: string;
  description: string;
  href: string;
  ctaLabel: string;
  icon: ReactNode;
  accentBgClassName?: string;
}

export interface EditorialQuickAccessGridProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  cards: QuickAccessCard[];
}

export function EditorialQuickAccessGrid({
  eyebrow,
  title,
  subtitle,
  cards,
}: EditorialQuickAccessGridProps) {
  return (
    <section className="bg-white py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          {eyebrow && (
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-800">
              {eyebrow}
            </p>
          )}
          <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-3 text-base leading-relaxed text-stone-600">
              {subtitle}
            </p>
          )}
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {cards.map((card) => (
            <Link
              key={card.title}
              href={card.href}
              className="group flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-7 transition hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-md"
            >
              <div>
                <div
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${
                    card.accentBgClassName ?? 'bg-emerald-50 text-emerald-800'
                  }`}
                >
                  {card.icon}
                </div>
                <h3 className="mt-5 font-serif text-xl font-semibold text-stone-900">
                  {card.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  {card.description}
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-stone-900 group-hover:text-emerald-800">
                {card.ctaLabel}
                <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
                  →
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
