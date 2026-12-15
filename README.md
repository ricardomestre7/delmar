# Casa Delmar · Furadouro

Site e gestão de catálogo próprios para o Casa Delmar. Referência funcional: estrutura pública Amanhecer, com implementação independente e fotografias fornecidas pelo promotor.

## Incluído

- Site responsivo, história, contactos, categorias e ligação ao Facebook.
- Catálogo pesquisável, filtros, fotografias por envio ou URL, preços opcionais e promoções com datas no fuso de Lisboa.
- Lista de compras no dispositivo, com copiar, marcar e remover artigos.
- Área `/admin`: autenticação, criação/edição de produtos, publicação, arquivo e recuperação, gestão de história/horário/folheto.
- Receção opcional de listas: gravação persistente e acompanhamento de estado no painel. Sem pagamento nem reserva automática; ativação bloqueada enquanto demonstração ou informação de privacidade vazia.
- SQLite persistente, registo de alterações e exportação JSON autenticada.

## Instalar na VPS / Coolify

1. Após integrar a PR em `main`, criar aplicação GitHub com Dockerfile, porta 3000.
2. Configurar `PUBLIC_ORIGIN` com a origem HTTPS exata, sem barra final. Ex.: `https://delmar.seudominio.pt`.
3. Definir `ADMIN_USER` e `ADMIN_PASSWORD` única (mínimo 16 caracteres) nas variáveis do Coolify; nunca no GitHub. Sem palavra-passe, a gestão fica indisponível.
4. Criar volume persistente em `/app/data`, gravável pelo utilizador 1000. A base de dados não abre nenhuma porta.
5. Publicar com HTTPS. Entrar em `/admin` e validar dados comerciais. As fotografias históricas fornecidas já estão incluídas.
6. Antes de ativar pedidos: confirmar a operação com a loja, preencher informação de privacidade e remover produtos de demonstração. Não foram inventados preços ou datas de fundação.

Não há dependências npm externas nem serviços pagos obrigatórios. Requer Node.js >=24.15, com `node:sqlite`.

## Desenvolvimento e verificação

```
ADMIN_USER=gestor ADMIN_PASSWORD="<definir-em-execucao>" npm run dev
npm run check
npm test
```

Variáveis `.env` não são carregadas automaticamente; o alojamento deve injetá-las. Para execução local, use exportação no terminal ou `node --env-file=.env server.mjs`.

## Operação e limites

- Site estático isolado pode ser pré-visualizado, mas a gestão requer o servidor Node.js desta aplicação. Não publicar apenas `dist` para uso operacional.
- Sem acesso ao sistema interno Amanhecer, API de stock, faturação, POS fiscal ou sincronização automática. O catálogo é mantido pelo gestor.
- Não foram enviados pedidos reais, mensagens ou pagamentos à loja.
- Os quatro artigos iniciais são exemplos sem preço. O banner de demonstração fica ativo até validação.
- As fotografias por envio ou URL são servidas pelo respetivo domínio; recomenda-se colocar os ficheiros autorizados em `dist/assets` para autonomia. O painel aceita envio de PNG/JPEG/WebP até 4 MB, guardados no volume persistente. Inclua a pasta media nas cópias de segurança.
- Um administrador configurado por ambiente; sessões de 8 horas, revogadas sempre que a aplicação reinicia (incluindo mudança de credenciais).
- Limite de 100 artigos por lista, pedidos de 64 KB e controlo de tentativas por IP da ligação. Atrás de proxy, o limite pode ser partilhado; o servidor não confia em `X-Forwarded-For`.
- Pedidos removidos automaticamente após 90 dias; exportações contêm dados pessoais. O painel lista os 500 pedidos mais recentes.
- A informação de privacidade, identificação fiscal e condições comerciais finais devem ser fornecidas/validadas pelo proprietário antes da abertura pública.

## Cópias de segurança

A exportação do painel inclui produtos/configurações/pedidos, não credenciais. Para restauro integral, parar a aplicação e copiar todo o volume `/app/data` (SQLite, WAL e SHM), ou usar uma cópia SQLite consistente. Restaurar o volume com a aplicação parada, permissões do utilizador 1000, e reiniciar. Não copiar apenas o `.sqlite` enquanto está em escrita. Configurar cópias periódicas no servidor; não há agendamento de backups incluído.

Para revogar todas as sessões, com a aplicação parada: `node --input-type=module -e "import {DatabaseSync} from 'node:sqlite';const db=new DatabaseSync(process.env.DATA_DIR+'/delmar.sqlite');db.exec('DELETE FROM sessions');db.close()"`.

Veja [análise da referência](docs/engenharia-reversa.md).

## Infraestrutura CylinderMargin preservada

Os diretórios `templates/`, `modules/` e `scripts/` existentes no repositório são preservados sem alteração. A documentação inicial encontra-se também em [infraestrutura original](docs/infraestrutura-original.md). O sistema Delmar utiliza o Dockerfile da raiz, sem ativar motores ou serviços alheios ao comércio da loja.

---

## Registo de engenharia — Claude (revisão cruzada e implementação)

**15 dez 2026 · ramo `claude/papeis-qr-notificacoes` · app `apps/delmar-web` (Next.js, a publicada no Coolify)**

Esta engenharia é o **protótipo-modelo da CylinderMargin para todas as outras verticais e setores** (MINHA REDE CORE): papéis da equipa, app instalável, QR Code, promoções por notificação, avisos internos e avisadores de pedidos nascem aqui e replicam-se nos restantes estabelecimentos.

### Diagnóstico (antes)
- Encomendas públicas sem limites: aceitava pedidos ilimitados, nomes de 200 000 caracteres, telefone e modalidade inválidos, produtos esgotados e sem consentimento RGPD.
- Códigos de encomenda `DM-` + 4 algarismos (9 000 combinações, colisões a partir de ~100 encomendas).
- Limite de tentativas de login contornável (usava o 1.º IP de `X-Forwarded-For`, escrito pelo cliente).
- `/api/sync/amanhecer` pública. Uma única senha para toda a equipa. Sem app instalável, QR Code, notificações nem nota Stripe.
- Chat interno: qualquer pessoa da equipa podia escrever com o nome de outra.

### Implementado e testado
| Área | O que ficou |
| --- | --- |
| Papéis | **Encarregado** (senha atual, acesso total) · **Moderadoras** (criadas pelo encarregado, utilizador + senha próprios; encomendas, catálogo, promoções, chat; sem resultados económicos nem gestão da equipa) · **Suporte técnico CylinderMargin** (`SUPPORT_PASSWORD` no Coolify; catálogo, licença, fornecedor; sem resultados, encomendas, chat nem avisos; visível no painel do encarregado) |
| Avisos internos | Encarregado envia aviso a uma funcionária ou a toda a equipa, normal ou urgente; cada uma confirma «Li»; o encarregado vê quem leu |
| Pedidos | Aviso em grande no painel com sinal sonoro; avisadores ESP32 por Wi-Fi via `GET /api/avisos?setor=…` (`AVISOS_TOKEN`) |
| Avisador de cada funcionária | `GET /api/avisos?funcionaria=<utilizador>`: o encarregado dispara pelo painel (aviso a ela ou a todas) → luz amarela (normal) ou vermelha (urgente) com o texto; verde para pedidos novos. Botão físico `POST /api/avisos?funcionaria=…` confirma «Li» e apaga a luz. Funcionária suspensa = avisador desligado |
| Clientes | App instalável (manifest, ícones, service worker), QR Code imprimível no painel, promoções por Web Push (open source, sem custos) |
| Encomendas | Validação completa, consentimento RGPD, stock e preço verificados, 5 encomendas/10 min por IP real, origem verificada, máx. 64 KB, códigos `DM-XXXXXXXX` |
| Centro de comando | Dashboard do encarregado com dados ao vivo (atualiza a cada 15 s): encomendas e valor do dia, fila por tratar, encomendas por hora, últimos 7 dias, produtos mais pedidos, avisos por ler por funcionária, catálogo, avisadores e suporte; ações rápidas. Só o encarregado (`/api/dashboard`) |
| Fotografias na montra | Equipa (encarregado, moderadoras, suporte) tira a foto do produto com o telemóvel no painel → reduzida a 1200 px → guardada em `/app/data/media` → aparece logo na montra pública (`/media/<uuid>.jpg`). Selo «Promoção» nos produtos em folheto; produtos sem foto mostram a categoria. PNG/JPEG/WebP verificados pelo conteúdo, máx. 4 MB |
| Rodapé | Nota Stripe (regra CylinderMargin) |

Sessões antigas do encarregado continuam válidas (formato de 4 partes). A senha do encarregado não foi alterada.

### Testes
- Build Next.js: sem erros. Consola do browser sem erros (telemóvel 390 px).
- 84/84 testes de papéis, rotas, encomendas, avisadores e promoções; 19/19 de comunicação interna; 14/14 dos avisadores por funcionária (disparo, cores, botão, suspensão); 11/11 das fotografias (envio, montra, permissões, ficheiros inválidos, caminho malicioso); dashboard verificado em telemóvel e computador com dados de teste (moderadoras e visitantes recebem 403).
- Os números do dashboard vêm do sistema (encomendas online, app, equipa). As vendas da caixa (POS) não estão ligadas: entram pelo fecho diário manual.

### Cópias de segurança
Incluir a pasta `/app/data/media` (fotografias) nas cópias do volume.

### Variáveis novas no Coolify
`SUPPORT_PASSWORD` (≥16) · `AVISOS_TOKEN` (≥24) · opcional `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` (se ausentes, são geradas e guardadas em `/app/data/vapid.json`) · `PUBLIC_ORIGIN` com o domínio exato.

### Estado
Implementado · Testado. **Não homologado**: falta o deploy, o teste do sr. Pedro em produção e a decisão de merge do Ricardo.

*Engenharia técnica: Claude (Anthropic) · revisão cruzada CylinderMargin*
