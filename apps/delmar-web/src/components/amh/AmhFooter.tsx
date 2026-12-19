import React from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { STORE_PROFILE } from '@/lib/store-data';

export function AmhFooter() {
  return (
    <footer className="border-t border-stone-800 bg-amh-navy text-stone-300">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-12 lg:px-8">
        <div className="md:col-span-5 space-y-4">
          <Link href="/" className="inline-block">
            <img
              src="/images/delmar-logo-novo.webp"
              alt="Delmar Supermercados"
              width={1919}
              height={820}
              className="h-auto w-44 rounded-lg bg-amh-cream object-contain p-1.5"
            />
          </Link>
          <p className="max-w-sm text-sm leading-relaxed text-stone-400">
            Supermercado de proximidade no Furadouro, integrado na rede Amanhecer.
          </p>
          <div>
            <a
              href={STORE_PROFILE.facebookPhotosUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-amh-red"
            >
              Facebook oficial <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <div className="md:col-span-3">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-white">
            Explorar
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link href="/catalogo" className="hover:text-white">Produtos</Link></li>
            <li><Link href="/folhetos" className="hover:text-white">Folhetos</Link></li>
            <li><Link href="/marca-propria" className="hover:text-white">Marca Própria</Link></li>
            <li><Link href="/novidades" className="hover:text-white">Novidades</Link></li>
            <li><Link href="/nutricao-bem-estar" className="hover:text-white">Nutrição &amp; Bem-estar</Link></li>
            <li><Link href="/quem-somos" className="hover:text-white">A nossa história</Link></li>
            <li><Link href="/lojas" className="hover:text-white">Visite-nos</Link></li>
          </ul>
        </div>

        <div className="md:col-span-4">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-white">
            Informação &amp; Acesso
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link href="/lojas" className="hover:text-white">
                Localização, horários e contactos
              </Link>
            </li>
            <li>
              <a
                href="https://www.livroreclamacoes.pt"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white"
              >
                Livro de Reclamações Eletrónico
              </a>
            </li>
            <li><Link href="/politica-privacidade" className="hover:text-white">Política de Privacidade</Link></li>
            <li><Link href="/termos-condicoes" className="hover:text-white">Termos e Condições</Link></li>
            <li><Link href="/politica-cookies" className="hover:text-white">Política de Cookies</Link></li>
            <li className="pt-2 flex flex-wrap items-center gap-4 text-xs text-stone-400">
              <Link href="/minha-rede" className="hover:text-white">
                Comunidade
              </Link>
              <span aria-hidden="true">·</span>
              <Link href="/painel" className="hover:text-white">
                Gestão
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-stone-400 sm:flex-row sm:px-6 lg:px-8">
          <p>
            © {new Date().getFullYear()} {STORE_PROFILE.name} · {STORE_PROFILE.locality}, {STORE_PROFILE.city}
          </p>
          <p>Minha Rede Market · CylinderMargin</p>
        </div>
      </div>
    </footer>
  );
}
