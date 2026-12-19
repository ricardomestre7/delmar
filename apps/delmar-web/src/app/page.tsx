import type { Metadata } from 'next';
import { BookOpen, HeartPulse, Sparkles } from 'lucide-react';
import {
  EditorialFeatureTrio,
  EditorialHero,
  EditorialQuickAccessGrid,
  EditorialStoryBand,
} from '@/components/core/MarketDesignSystem';

export const metadata: Metadata = {
  title: 'Delmar Supermercados — Da nossa casa para a sua',
  description:
    'Supermercado de proximidade no Furadouro. Padaria, frescos, mercearia e seleção diária com qualidade e confiança.',
};

export default function HomePage() {
  return (
    <div className="bg-white">
      <EditorialHero
        eyebrow="Furadouro · Rede Amanhecer"
        title="Da nossa casa para a sua"
        subtitle="Um supermercado de proximidade construído ao longo de gerações, com foco na qualidade dos frescos, no cuidado diário com o atendimento e na confiança da vizinhança."
        imageSrc="/images/historia/fachada-delmar-principal.jpg"
        imageAlt="Fachada do Delmar Supermercados no Furadouro"
        primaryAction={{ label: 'Explorar produtos', href: '/catalogo' }}
        secondaryAction={{ label: 'Visite-nos', href: '/lojas' }}
        accentClassName="border-amh-red/20 bg-amh-cream text-amh-red"
      />

      <EditorialFeatureTrio
        eyebrow="Áreas comerciais"
        title="O essencial do dia a dia, escolhido com critério"
        subtitle="Organização clara por secções para facilitar a sua visita e a consulta do nosso sortido."
        items={[
          {
            tag: 'Pão & Pastelaria',
            title: 'Padaria',
            description:
              'Pão tradicional, pastelaria e opções de pequeno-almoço e lanche para a rotina da família.',
            href: '/catalogo?category=Padaria',
            ctaLabel: 'Ver secção',
            imageSrc: '/images/padaria-editorial.jpg',
            imageAlt: 'Secção de Padaria do Delmar Supermercados',
          },
          {
            tag: 'Seleção natural',
            title: 'Frescos',
            description:
              'Frutas, legumes e produtos frescos selecionados para uma alimentação equilibrada.',
            href: '/catalogo?category=Frutas%20e%20legumes',
            ctaLabel: 'Ver secção',
            imageSrc: '/images/nutricao-bem-estar-hero.jpg',
            imageAlt: 'Frutas e legumes frescos',
          },
          {
            tag: 'Despensa completa',
            title: 'Mercearia',
            description:
              'Produtos base de despensa, marca própria Amanhecer e referências para todas as refeições.',
            href: '/catalogo?category=Mercearia',
            ctaLabel: 'Ver secção',
            imageSrc: '/images/mercearia-editorial.jpg',
            imageAlt: 'Secção de Mercearia organizada',
          },
        ]}
      />

      <EditorialStoryBand
        eyebrow="Identidade & Proximidade"
        title="Uma casa com raízes no Furadouro"
        body="O Delmar cresceu junto da comunidade local, mantendo uma relação direta com quem nos visita todos os dias. Conheça o percurso da nossa equipa e a história desta loja."
        ctaLabel="A nossa história"
        ctaHref="/quem-somos"
        imageSrc="/images/historia/casa-delmar-pintura-editorial.jpg"
        imageAlt="Interpretação artística da histórica Casa Delmar no Furadouro"
        caption="Interpretação artística baseada na fotografia histórica original da Casa Delmar."
      />

      <EditorialQuickAccessGrid
        eyebrow="Acesso rápido"
        title="Folhetos, nutrição e novidades da loja"
        subtitle="Consulte campanhas em vigor, informação alimentar e atualizações sazonais."
        cards={[
          {
            title: 'Folhetos',
            description:
              'Consulte os folhetos comerciais e campanhas da rede Amanhecer disponíveis para a loja.',
            href: '/folhetos',
            ctaLabel: 'Abrir folhetos',
            icon: <BookOpen className="h-5 w-5" />,
            accentBgClassName: 'bg-amh-cream text-amh-red',
          },
          {
            title: 'Nutrição & Bem-estar',
            description:
              'Informação nutricional, listas de ingredientes, alergénios e escolhas conscientes.',
            href: '/nutricao-bem-estar',
            ctaLabel: 'Explorar nutrição',
            icon: <HeartPulse className="h-5 w-5" />,
            accentBgClassName: 'bg-emerald-50 text-emerald-800',
          },
          {
            title: 'Novidades',
            description:
              'Receitas práticas, sugestões sazonais e atualizações publicadas pela nossa equipa.',
            href: '/novidades',
            ctaLabel: 'Ver novidades',
            icon: <Sparkles className="h-5 w-5" />,
            accentBgClassName: 'bg-amber-50 text-amber-800',
          },
        ]}
      />
    </div>
  );
}
