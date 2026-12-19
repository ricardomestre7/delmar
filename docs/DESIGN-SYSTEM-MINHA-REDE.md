# Design System Editorial — Minha Rede Market

Este documento descreve os componentes editoriais reutilizáveis criados em `apps/delmar-web/src/components/core/MarketDesignSystem.tsx` para a requalificação da página inicial do **Delmar Supermercados** e futura replicação nas restantes verticais da **Minha Rede** (nomeadamente **Farmácia** e **Padaria**).

---

## 1. Princípios Visuais

1. **Hierarquia Editorial Limpa**: A página inicial (Home) não funciona como catálogo completo nem repositório operacional; apresenta apenas 6 blocos estruturais:
   - Cabeçalho institucional + navegação horizontal (`AmhMenu`)
   - Hero institucional único (`EditorialHero`)
   - Trio visual de áreas comerciais (`EditorialFeatureTrio`)
   - Faixa de história / identidade (`EditorialStoryBand`)
   - Grelha de acessos rápidos (`EditorialQuickAccessGrid`)
   - Rodapé institucional sem repetições (`AmhFooter`)
2. **Tipografia e Espaço em Branco**: Títulos em `font-serif`, corpo em sans-serif legível, fundo quente `#faf9f6` / `#f5f3ee` / `#ffffff`, espaçamento vertical amplo (`py-16 sm:py-20 lg:py-24`) e bordas subtis `stone-200`.
3. **Fotografia Proporcional**: Contentores fixos `aspect-[4/3]` com `object-cover` e `sizes` responsivos; cartões de produto no catálogo mantêm `1:1` com `object-contain` para não cortar embalagens.
4. **Zero Conteúdo Não Confirmado**: Preços, horários provisórios e testemunhos não validados ficam fora da Home. Localização, contactos e horários concentram-se em `/lojas`.

---

## 2. Componentes em `@/components/core/MarketDesignSystem`

| Componente | Responsabilidade | Props Principais |
|---|---|---|
| `EditorialHero` | Bloco de abertura com título editorial, subtítulo, CTAs e fotografia 4:3 | `eyebrow`, `title`, `subtitle`, `imageSrc`, `imageAlt`, `primaryAction`, `secondaryAction`, `accentClassName` |
| `EditorialFeatureTrio` | 3 cartões de áreas comerciais principais com fotografia 4:3 e link | `eyebrow`, `title`, `subtitle`, `items[3]` (`tag`, `title`, `description`, `href`, `ctaLabel`, `imageSrc`, `imageAlt`) |
| `EditorialStoryBand` | Apresentação institucional com fotografia real e CTA para história | `eyebrow`, `title`, `body`, `ctaLabel`, `ctaHref`, `imageSrc`, `imageAlt`, `caption` |
| `EditorialQuickAccessGrid` | 3 cartões funcionais de acesso rápido (com ícone, resumo e ação) | `eyebrow`, `title`, `subtitle`, `cards[3]` (`title`, `description`, `href`, `ctaLabel`, `icon`, `accentBgClassName`) |

---

## 3. Replicação por Vertical

### Vertical: Farmácia (ex.: Superfarma / Farmácia de Proximidade)
- `EditorialHero`: `eyebrow="Farmácia de Proximidade"`, `title="Cuidado próximo para a sua saúde"`, `accentClassName="border-emerald-200 bg-emerald-50 text-emerald-800"`.
- `EditorialFeatureTrio`:
  1. **Dermocosmética** → `/catalogo?category=Dermocosmetica`
  2. **Saúde & Bem-estar** → `/catalogo?category=Saude`
  3. **Puericultura & Família** → `/catalogo?category=Bebe`
- `EditorialStoryBand`: ligação para `/quem-somos` (equipa farmacêutica e história local).
- `EditorialQuickAccessGrid`: **Serviços Farmacêuticos**, **Conselhos de Saúde**, **Encomendas / Reservas**.

### Vertical: Padaria & Pastelaria
- `EditorialHero`: `eyebrow="Forno Diário"`, `title="Pão quente e pastelaria tradicional"`, `accentClassName="border-amber-200 bg-amber-50 text-amber-900"`.
- `EditorialFeatureTrio`:
  1. **Pão Tradicional** → `/catalogo?category=Pao`
  2. **Pastelaria & Bolos** → `/catalogo?category=Pastelaria`
  3. **Cafetaria & Pequeno-almoço** → `/catalogo?category=Cafetaria`
- `EditorialStoryBand`: ligação para `/quem-somos` (receita e mestria do padeiro).
- `EditorialQuickAccessGrid`: **Fornadas do Dia**, **Encomendas Festivas**, **Ingredientes & Alergénios**.

---

## 4. Diagnóstico Técnico — "310 referências, 1 confirmada e 0 produtos exibidos"

Na auditoria técnica à versão anterior da Home (`apps/delmar-web/src/app/page.tsx`):

1. A Home incorporava `<CatalogClient initialFilterFlyer />`, que iniciava o filtro de promoções em `flyer` (`p.isFlyerOffer === true`).
2. Os 18 registos demonstrativos do seed inicial (`CATALOG_PRODUCTS`) não possuem `imageUrl`, pelo que `filterPublicCatalog()` os oculta legitimamente da vista pública.
3. As **310 referências** importadas na biblioteca `reference-library.json` (Open Food Facts / Amanhecer) têm `isFlyerOffer: false`, assim como o produto confirmado em `catalog.json`.
4. Resultado: na Home, o filtro `initialFilterFlyer` devolvia **0 produtos visíveis**, apesar de existirem 310 referências na biblioteca e 1 produto confirmado no catálogo.

### Resolução Aplicada
- A Home foi limpa e deixou de incorporar `<CatalogClient initialFilterFlyer />`, encaminhando o utilizador para `/catalogo` (Produtos) e `/folhetos`.
- A rota `GET /api/catalog` passou a devolver explicitamente os contadores separados (`count`, `confirmedCount`, `referencePreviewCount`, `totalReferencesInLibrary`) mantendo compatibilidade integral com os consumidores existentes de `items` e `count` e sem eliminar qualquer registo das bases de dados.
