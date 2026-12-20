import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { STORE_PROFILE } from '@/lib/store-data';

export const metadata: Metadata = {
  title: 'A nossa história — Delmar Supermercados',
  description:
    'Crónica documental e memória local da Casa Delmar no Furadouro, de geração em geração.',
};

const ARCHIVE_MEMORIES = [
  {
    era: 'Arquivo · Há 11 anos',
    title: 'Delmar Supermercados',
    src: '/images/historia/delmar-ha-11-anos.png',
    width: 680,
    height: 510,
    caption:
      'Registo real da fachada de há 11 anos, testemunho da continuidade da casa no Furadouro.',
    isArtistic: false,
  },
  {
    era: 'Presente · Fachada Real',
    title: 'Supermercado Delmar · Furadouro',
    src: '/images/historia/fachada-delmar-principal.jpg',
    width: 1280,
    height: 960,
    caption:
      'A loja atual na Avenida dos Bombeiros Voluntários do Porto, n.º 34, preservando o atendimento próximo de sempre.',
    isArtistic: false,
  },
];

const ARCHIVE_THUMBNAILS = [
  {
    title: 'Origens no Furadouro',
    src: '/images/historia/origens-furadouro.jpg',
    caption: 'Registo de arquivo do edifício original junto ao mar (detalhes históricos a confirmar pelo Sr. Pedro).',
  },
  {
    title: 'Comunidade e vizinhos',
    src: '/images/historia/comunidade-vizinhos.jpg',
    caption: 'Momentos de convívio e proximidade com moradores e visitantes do Furadouro.',
  },
];

const FAMILY_FACES = ['Sr. Pedro', 'Alice', 'Paula', 'Eduarda', 'Luísa'];

export default function QuemSomosPage() {
  return (
    <div className="bg-[#faf6ee] text-stone-900">
      {/* 1. A Casa Delmar — Onde tudo começou. */}
      <section className="border-b border-[#e5dac6] bg-[#f5efe2] py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7c5c38]">
                A nossa história · Furadouro, Ovar
              </p>
              <h1 className="font-serif text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl lg:leading-[1.12]">
                A Casa Delmar — Onde tudo começou.
              </h1>
              <p className="text-base leading-relaxed text-stone-700 sm:text-lg">
                Na <strong>{STORE_PROFILE.address}</strong>, a antiga Casa Delmar nasceu como ponto de
                encontro e abastecimento da comunidade piscatória e dos primeiros veraneantes do Furadouro.
              </p>
              <p className="text-sm leading-relaxed text-stone-600 sm:text-base">
                As datas exatas da fundação, os nomes dos fundadores e os marcos cronológicos iniciais
                permanecem reservados para validação documental direta com o <strong>Sr. Pedro</strong>,
                garantindo rigor histórico sem qualquer dado presumido.
              </p>
            </div>

            <div className="lg:col-span-6">
              <figure className="overflow-hidden rounded-2xl border border-[#dfd2bc] bg-white p-2 shadow-sm">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#efe6d5]">
                  <Image
                    src="/images/historia/casa-delmar-pintura-editorial.jpg"
                    alt="Interpretação artística em pintura realista da antiga Casa Delmar no Furadouro"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                  />
                </div>
                <figcaption className="px-2 pt-3 pb-1 text-xs leading-relaxed text-stone-600">
                  Interpretação artística em pintura realista baseada na fotografia histórica original da
                  Casa Delmar (anos 50).
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* 2. O Furadouro de outros tempos. */}
      <section className="border-b border-[#e5dac6] bg-[#faf6ee] py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7c5c38]">
            Memória Territorial
          </p>
          <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
            O Furadouro de outros tempos.
          </h2>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-stone-700">
            Ao longo das décadas, o Furadouro cresceu entre o mar, o casario tradicional e a vida de
            bairro. A Casa Delmar acompanhou esse percurso lado a lado com moradores e famílias que
            regressavam todos os verões.
          </p>

          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {ARCHIVE_THUMBNAILS.map((item) => (
              <figure
                key={item.title}
                className="flex items-center gap-5 rounded-2xl border border-[#e3d7c3] bg-[#f5efe2]/70 p-4"
              >
                <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-[#d8c9b0] bg-[#efe6d5]">
                  <img
                    src={item.src}
                    alt={item.title}
                    className="h-full w-full object-cover sepia-[.22]"
                  />
                </div>
                <figcaption className="space-y-1">
                  <h3 className="font-serif text-lg font-semibold text-stone-900">{item.title}</h3>
                  <p className="text-xs leading-relaxed text-stone-600">{item.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 3. De geração em geração. */}
      <section className="border-b border-[#e5dac6] bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7c5c38]">
              Pessoas da Casa
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
              De geração em geração.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-stone-700">
              A continuidade desta casa faz-se no trato diário e na confiança construída ao balcão. As
              memórias individuais e registos biográficos da equipa aguardam confirmação do{' '}
              <strong>Sr. Pedro</strong> antes da sua publicação definitiva.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {FAMILY_FACES.map((name) => (
              <article
                key={name}
                className="rounded-2xl border border-[#e5dac6] bg-[#faf6ee] p-6"
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8a6a43]">
                  Equipa Delmar
                </p>
                <h3 className="mt-1.5 font-serif text-xl font-semibold text-stone-900">{name}</h3>
                <p className="mt-2 text-xs leading-relaxed text-stone-600">
                  Registo histórico e testemunho a confirmar com o Sr. Pedro.
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Memórias do Delmar. */}
      <section className="border-b border-[#e5dac6] bg-[#f5efe2] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7c5c38]">
              Acervo Documental
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
              Memórias do Delmar.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-stone-700">
              Da fachada de há 11 anos ao estabelecimento atual, cada fase preserva a mesma vocação de
              serviço à vizinhança.
            </p>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-2">
            {ARCHIVE_MEMORIES.map((mem) => (
              <figure
                key={mem.title}
                className="overflow-hidden rounded-2xl border border-[#dfd2bc] bg-white shadow-sm"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#efe6d5]">
                  <Image
                    src={mem.src}
                    alt={mem.title}
                    fill
                    loading="eager"
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover"
                  />
                </div>
                <figcaption className="p-6">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7c5c38]">
                    {mem.era}
                  </span>
                  <h3 className="mt-1 font-serif text-xl font-semibold text-stone-900">
                    {mem.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600">{mem.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Da tradição ao futuro. */}
      <section className="border-b border-[#e5dac6] bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7c5c38]">
            Continuidade
          </p>
          <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
            Da tradição ao futuro.
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-stone-700">
            Preservar a essência da mercearia de proximidade significa hoje unir o atendimento pessoal
            à clareza da consulta digital — permitindo a moradores e visitantes conhecer o sortido,
            informação alimentar e localização da loja com serenidade.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3.5">
            <Link
              href="/catalogo"
              className="rounded-full bg-stone-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-stone-800"
            >
              Consultar produtos
            </Link>
            <Link
              href="/lojas"
              className="rounded-full border border-stone-300 bg-white px-6 py-3 text-sm font-semibold text-stone-800 transition hover:bg-stone-50"
            >
              Visite-nos no Furadouro
            </Link>
          </div>
        </div>
      </section>

      {/* 6. Uma mensagem à comunidade. */}
      <section className="bg-[#faf6ee] py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7c5c38]">
              Encerramento
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-stone-900 sm:text-4xl">
              Uma mensagem à comunidade.
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-base leading-relaxed text-stone-700">
              Da nossa casa para a sua — obrigado a todos os que fazem parte da história do Delmar no
              Furadouro.
            </p>
          </div>

          <figure className="mt-10 overflow-hidden rounded-2xl border border-[#dfd2bc] bg-amh-navy shadow-md">
            <video
              controls
              playsInline
              preload="metadata"
              poster="/videos/delmar-apresentacao.jpg"
              width={1280}
              height={720}
              aria-label="Vídeo de boas-vindas do Delmar Supermercados"
              className="aspect-video h-auto w-full object-contain"
            >
              <source src="/videos/delmar-apresentacao.mp4" type="video/mp4" />
              O seu navegador não suporta a reprodução de vídeo.{' '}
              <a href="/videos/delmar-apresentacao.mp4">Abrir vídeo do Delmar</a>.
            </video>
            <figcaption className="bg-stone-900 px-5 py-3.5 text-xs leading-relaxed text-stone-200">
              Mensagem de boas-vindas do Delmar Supermercados à comunidade do Furadouro.
            </figcaption>
          </figure>
        </div>
      </section>
    </div>
  );
}
