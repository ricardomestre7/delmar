import type { Metadata } from 'next';
import Image from 'next/image';
import { ExternalLink } from 'lucide-react';
import { AmhRecipes } from '@/components/amh/AmhRecipesAndFaqs';
import { STORE_PROFILE } from '@/lib/store-data';

export const metadata: Metadata = {
  title: 'Novidades & Receitas',
  description: 'Receitas práticas, campanhas sazonais e novidades diárias do Delmar Supermercados no Furadouro.',
};

export default function NovidadesPage() {
  return (
    <div className="bg-white">
      <section className="bg-amh-cream py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="text-xs font-bold uppercase tracking-wider text-amh-red">
            Dia a Dia no Furadouro
          </span>
          <h1 className="amh-h1 mt-2 text-amh-navy">Novidades &amp; Receitas</h1>
          <p className="mt-3 max-w-2xl text-base text-amh-slate">
            Acompanhe as chegadas diárias de fruta, peixe, pão quente e sugestões da nossa equipa no
            Facebook oficial do Delmar Supermercados.
          </p>
          <a
            href={STORE_PROFILE.facebookPhotosUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-amh-red px-6 py-3 text-sm font-bold text-white transition hover:bg-amh-red-deep"
          >
            Ver Álbum de Fotos no Facebook
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </section>

      <section className="border-b border-stone-200 bg-white py-12">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 sm:px-6 md:grid-cols-12 lg:px-8">
          <div className="md:col-span-4 flex justify-center">
            <div className="relative aspect-square w-52 overflow-hidden rounded-2xl border border-stone-200 bg-amh-cream p-4">
              <Image
                src="/images/delmar-mascote-personalizado.webp"
                alt="Mascote oficial do Delmar Supermercados"
                fill
                sizes="208px"
                className="object-contain p-2"
              />
            </div>
          </div>
          <div className="md:col-span-8 space-y-3">
            <span className="inline-block rounded-full bg-amh-cream px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amh-red">
              Campanhas Sazonais · Delmar
            </span>
            <h2 className="font-serif text-2xl font-semibold text-stone-900 sm:text-3xl">
              Épocas festivas e ações especiais na loja
            </h2>
            <p className="text-sm leading-relaxed text-stone-600 sm:text-base">
              As iniciativas sazonais da loja e a comunicação com a mascote oficial do Delmar são
              partilhadas nesta secção mediante aprovação da equipa, mantendo a página inicial limpa
              e focada no essencial.
            </p>
          </div>
        </div>
      </section>

      <AmhRecipes />
    </div>
  );
}
