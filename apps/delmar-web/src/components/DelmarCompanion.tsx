import { CMCompanion } from '@/components/CMCompanion';
import type { CompanionTopic } from '@/lib/cm-companion';
const topics: CompanionTopic[] = [
  { label: 'Produtos', href: '/catalogo', answer: 'Consulte o catálogo para navegar pelos produtos. A disponibilidade deve ser confirmada com a loja.', terms: ['produtos', 'produto', 'catalogo', 'pao', 'leite', 'fruta', 'stock', 'preco', 'precos'] },
  { label: 'Folhetos', href: '/folhetos', answer: 'Veja os folhetos e ofertas na área de promoções.', terms: ['folhetos', 'folheto', 'promocao', 'promocoes', 'oferta', 'ofertas', 'desconto'] },
  { label: 'Horários e contactos', href: '/lojas', answer: 'Consulte a página da loja para horários, localização e contactos atualizados.', terms: ['horarios', 'horario', 'localizacao', 'morada', 'contactos', 'telefone', 'aberto', 'fechado'] },
  { label: 'Conhecer o Delmar', href: '/quem-somos', answer: 'Conheça a história do Delmar na página Quem Somos.', terms: ['historia', 'delmar', 'quem somos'] }
];
export function DelmarCompanion() {
  const path = process.env.NEXT_PUBLIC_CM_COMPANION_AVATAR;
  const avatar = path && /^\/images\/[a-zA-Z0-9._/-]+\.(?:png|jpe?g|webp)$/i.test(path) && !path.includes('..') ? path : undefined;
  return <CMCompanion storeName="Delmar Supermercados" topics={topics} avatar={avatar} />;
}
