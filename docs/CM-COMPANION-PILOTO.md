# CM Companion — piloto Delmar
## Estado
Primeiro componente reutilizável de orientação por regras locais; não é ainda uma integração de IA generativa. Não faz pedidos, pagamentos, acesso a dados pessoais ou alterações de catálogo, não recebe áudio e não usa API externa. A leitura opcional usa uma voz pt-PT instalada localmente, se disponível.
## Experimentar
Na aplicação Next de `apps/delmar-web`, executar em ambiente de teste e abrir `/companion-piloto`. O piloto é uma rota não indexável, não uma área autenticada. Não publicar a branch sem avaliação.
Para habilitar a bolha em todas as páginas, definir `NEXT_PUBLIC_CM_COMPANION_ENABLED=true` no build de teste. Por omissão não aparece no layout global.
Após confirmação do titular de que autoriza esta utilização do avatar, apontar `NEXT_PUBLIC_CM_COMPANION_AVATAR` para o ficheiro existente em `/images/...` (png, jpg, jpeg ou webp). Não foi copiada uma imagem nem criada uma nova representação do titular. A interface identifica sempre o assistente como digital: não imita a voz do titular.
Se não houver imagem autorizada ou esta falhar, aparece a marca provisória CM.
## Verificação
`node --test tests/cm-companion.test.mjs` (Node 24). Testar também build Next, navegação e interação em desktop/mobile, foco/teclado, leitura de voz, contraste e sobreposição com carrinho, antes de merge/deploy. Próximas fases: integração autenticada com ALKEVX Voice Intelligence, microfone com consentimento explícito, espectro falante e contexto limitado por permissões; nenhum destes recursos está ativo neste piloto.
