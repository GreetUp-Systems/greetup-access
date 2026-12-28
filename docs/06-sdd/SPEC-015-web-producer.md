# SPEC-015 — App web · Sistema do produtor

> **Status:** aprovada em 07/10/2026; a v2.0 (15E), em 23/12/2026; a v2.2 (15F), em 24/12/2026; a v3.0 (15G),
> em 26/12/2026
>
> **Versão:** 3.5 (o Pronto do Recebimento passa a ser o saldo, SPEC-011 §7: substitui F4 e F5); 3.4 ("Dados de quem vai" na página do evento, SPEC-019 19B); 3.3 (15H: os formulários do Recebimento, uma pergunta por tela, F7 a F15); 3.2 (15H: a tela principal do Recebimento, F1 a F6); 3.1 (a barra lateral plana, L10); 3.0 (15G: criar evento em seis perguntas, com o evento se formando na tela, a página do evento
> que se edita tocando nela e a publicação, C1 a C13); 2.3 (Criar perfil mostra a conta em uso e recusa e-mail no nome, N9); 2.2 (15F: o Painel ao vivo, L1 a L9); 2.1 (o gráfico do Painel passa à SPEC-018); 2.0 (15E: os dados que a BlindPay exige de brasileiros desde 18/12/2026, R11 a R15);
> 1.9 (Evento em passos curtos, sem rolar: o rascunho em 3 passos, os detalhes em 4 e a
> página do evento com o resumo por seção e a publicação, E4–E7; a capa no cartaz do celular); 1.8
> (formulários do Recebimento em passos curtos, sem rolar, e o CEP preenchendo o
> endereço, R10); 1.7 (fecho da 15C: confirmação pelo webhook, textos do Figma, as mesmas rotas no
> desktop, fila de ativação por confirmação, arquivos até 3 MB, os 82 quadros e o mapa de erros);
> 1.6 (decisões da 15C, R1–R9); 1.5 (15C: Criar perfil leva ao Painel quem já tem perfil; 15D: a
> capa no cartaz da página do evento, vinda da SPEC-016 S21; 1.4: estados do sistema, Eventos e
> Perfil aprovados no Figma)
>
> **Atualizada em:** 26/12/2026
>
> **Depende de:** SPEC-003 (onboarding do produtor), SPEC-004 (eventos), SPEC-005 (compras),
> SPEC-014 (base do web, identificação, assinatura no navegador), SPEC-016 16A (moldura do site, antes
> do 9D) e a [arquitetura de informação](../design/information-architecture.md).

## 1. Objetivo

Dar ao web o sistema do produtor, a camada que só aparece depois do login e do perfil de produtor
(D-29):

1. o esqueleto: barra lateral no desktop (Sidebar do shadcn, com a conta no rodapé e o menu com
   "Sair"), Barra de abas no celular e o Perfil do produtor;
2. o Painel: avisos, pendências, números, gráfico de vendas por dia, próximo evento, vendas
   recentes e eventos;
3. a entrada focada (Criar perfil) e o Recebimento: conta de recebimento (Stellar, assinada no
   navegador, D-28) e a verificação da BlindPay (termos, dados, documentos, pedido de informações e
   recusa);
4. o Evento: lista, criar, editar (com capa, categoria e cidade), tipos de ingresso, publicar e o link
   do evento publicado.

Ao final, um produtor real fica pronto pelo produto, sem script, e a compra de ponta a ponta pode
ser validada (§11). O site público (vitrine, busca, Para produtores, Conta) é a SPEC-016.

## 2. Fontes

- **Estrutura:** [`docs/design/information-architecture.md`](../design/information-architecture.md).
- **Telas:** páginas "App" e "Produtor" do
  [Design System](https://www.figma.com/design/WYqT9b0lxW4QhWmjuoPblV) (§5). Releia cada nó antes de
  implementar a tela.
- **Referências de qualidade:** blocos `sidebar-07` e `dashboard-01` do shadcn/ui e as referências
  visuais trazidas pelo Matheus em 06/10/2026.
- **Fluxo, regras e perguntas:** grupo "Fluxo · Onboarding do produtor" do
  [FigJam](https://www.figma.com/board/2lbuNUP0m7qulZGR9cVALm).
- **Componentes:** [`docs/design/component-map.md`](../design/component-map.md).
- **BlindPay:** KYC Standard de pessoa física, termos, RFI e recusa (skill `blindpay`, `kb/kyc.md`).

## 3. Decisões desta SPEC (06/10/2026)

| #   | Decisão                                                                                                                                                                                                                                                                                                                                                                                                     |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| N1  | Duas camadas (D-29): esta SPEC é o sistema do produtor; o site público é a SPEC-016. Só aparece o que existe.                                                                                                                                                                                                                                                                                               |
| N2  | Desktop: barra lateral (Sidebar do shadcn, `collapsible="icon"`, ⌘B; o desenho é o da L10), com Painel, Eventos, Entrada (SPEC-009) e Recebimento e a conta no rodapé. Celular: Barra de abas Painel · Eventos · Entrada · Recebimento e o avatar no topo, que abre a conta numa folha.                                                                                                                     |
| N3  | O menu da conta tem Perfil do produtor, Meus ingressos, Ir para o site e Sair, no desktop e no celular. Meus ingressos e Ir para o site levam ao site público.                                                                                                                                                                                                                                              |
| N4  | Sem busca ⌘K nem paleta de comandos: a navegação tem quatro itens e a lista de Eventos tem a própria busca (08/10/2026).                                                                                                                                                                                                                                                                                    |
| N5  | O sistema exige sessão e perfil de produtor. Sem sessão, a identificação da SPEC-014; sem perfil, Criar perfil, numa tela focada, sem a navegação: no desktop, logo e "Voltar ao site"; no celular, a Barra superior com voltar e "Vender ingressos" (v1.7, como as outras páginas internas). "Começar a vender", no site, leva até aqui.                                                                   |
| N6  | O Painel tem ingressos vendidos e vendas com tendência contra o período anterior, o gráfico de vendas por dia e as vendas recentes, sem dados de quem comprou (15A). Gráficos e comparações além disso ficam para a SPEC-012.                                                                                                                                                                               |
| N7  | Recebimento é item da navegação. No celular, a raiz da aba mostra o estado da verificação (em análise, pendência, recusado, liberando, pronto, erro); termos, dados e documentos abrem como páginas internas, com voltar e sem abas.                                                                                                                                                                        |
| N8  | O logo acompanha o tema: a palavra "Access" usa `text/primary` (no Figma, ajustado; no código, entra na 15B). Hoje ela é branca fixa e some no modo claro.                                                                                                                                                                                                                                                  |
| N9  | Criar perfil diz com qual conta a pessoa está, com a saída para usar outra, e o nome público não aceita e-mail, na tela e na API. Em 25/12/2026, no staging, quem já estava na conta de comprador tomou a tela pelo login e o e-mail virou nome público de um perfil a mais.                                                                                                                                |
| P1  | Só pessoa física (KYC Standard) no piloto. Empresa (KYB) vem antes da abertura ao mercado (07/10/2026).                                                                                                                                                                                                                                                                                                     |
| P2  | (Substituída pela R13.) O comprovante de endereço fica fora do formulário (opcional no KYC Standard); se a BlindPay pedir, chega como pedido de informações (RFI).                                                                                                                                                                                                                                          |
| P3  | O motivo da recusa é lido na hora da BlindPay, como o RFI, e não é gravado nem logado: só os `kyc_warnings` não resolvidos, com código e mensagem. Os `fraud_warnings` são sinais do modelo de risco, não motivos, e não saem da API (08/10/2026).                                                                                                                                                          |
| P4  | "Corrigir e enviar de novo" reabre Seus dados com os dados da tentativa recusada, lidos na hora da BlindPay; os documentos são enviados de novo.                                                                                                                                                                                                                                                            |
| P5  | O detalhe de taxas ao definir o preço (D-27) fica para a SPEC financeira. O preço mostra o mínimo e "A taxa de serviço é paga por quem compra, por cima do preço."                                                                                                                                                                                                                                          |
| P6  | Cancelar e apagar evento, e apagar tipo de ingresso, ficam fora: o cancelamento ainda não invalida ingressos nem avisa compradores.                                                                                                                                                                                                                                                                         |
| P7  | Avisos de vendas pausadas e de pedido de informações no Painel, calculados do estado que a API já devolve; sem e-mail.                                                                                                                                                                                                                                                                                      |
| P8  | Componentes novos no Design System (§5.3); tokens novos `size/sidebar` (240), `size/sidebar-collapsed` (60), `size/avatar-s` (32), `size/avatar-m` (40) e, na 15B, as medidas fixas das telas: `size/column-s`, `size/column-m`, `size/column-l`, `size/column-xl`, `size/search-field`, `size/section-aside`, `size/menu`, `size/empty-text`, `size/chart`, `size/chart-compact` e `size/dashboard-aside`. |
| E1  | Capa do evento em 16:9, enviada do navegador direto ao Cloudflare R2 por URL assinada (D-30): JPG, PNG ou WebP até 5 MB; fora de 16:9, a imagem é cortada no centro na exibição. Obrigatória para publicar (07/10/2026).                                                                                                                                                                                    |
| E2  | Categoria do evento, de uma lista fixa: Shows, Festas, Teatro, Stand-up, Esportes, Festivais, Infantil, Cursos e Gastronomia. Obrigatória para publicar.                                                                                                                                                                                                                                                    |
| E3  | Cidade do evento escolhida da base do IBGE (código, nome e UF), separada do endereço, que fica com rua e número. Obrigatória para publicar.                                                                                                                                                                                                                                                                 |

### Decisões da 15C (14/10/2026)

| #   | Decisão                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Envio da verificação que ficou sem resposta não trava o produtor (v1.7): a BlindPay não busca cadastro pelo `external_id`, então a API liga a tentativa pendente ao cadastro criado quando o webhook do customer chega com o id do produtor. Sem isso em 10 minutos desde o último envio, um envio novo encerra a pendente e segue; antes, o envio responde `409` e a tela mostra "Envio em processamento". O IP sai do cadastro (SPEC-003 v1.8).                                                                     |
| R2  | "Corrigir e enviar de novo" repassa pelos Termos (cada aceite vale para um cadastro só), reabre Seus dados com os dados da tentativa recusada, lidos antes, e pede os documentos de novo. Uma tentativa que falha na criação não esconde a recusa anterior: ela volta a ser a atual (SPEC-003 v1.7). Emenda a P4.                                                                                                                                                                                                     |
| R3  | "Conta com erro" aparece quando a preparação da conta de recebimento falhou de vez (`stellar.status` `failed`); "Tentar de novo" prepara de novo e pede a assinatura.                                                                                                                                                                                                                                                                                                                                                 |
| R4  | A recusa (v1.7, texto do Figma) tem o título "A verificação foi recusada" e a frase "Confira seus dados e documentos e envie de novo. A nova verificação começa pelos termos e traz preenchidos os dados que você já informou."; abaixo, o motivo de cada aviso como a BlindPay o informou, em "Detalhe informado pela BlindPay": a BlindPay não publica a lista de códigos. Sem aviso, o quadro não aparece. Emenda o §8.                                                                                            |
| R5  | Tamanho dos arquivos (v1.7): em 30/10/2026 a BlindPay Development recusou 5,2 MB com `FILES_TOO_LARGE` (o limite dela é de 5 MiB). O navegador reduz as fotos acima de 3 MB antes do envio, e o PDF vai até 3 MB; a API recusa acima disso (SPEC-003 v1.8).                                                                                                                                                                                                                                                           |
| R6  | O sistema do produtor inteiro retoma a conta de recebimento em segundo plano (prepara sem assinar, confere o envio e registra a carteira na BlindPay) enquanto ela estiver a caminho, com limite de tentativas; quando falta a assinatura, quem pede é o Recebimento. A retomada não mexe em conta `failed`: só o "Tentar de novo" da Conta com erro (v1.7, R3).                                                                                                                                                      |
| R7  | No navegador, as preparações de conta (a do comprador, ao entrar, e a do produtor) correm numa fila, para não pedirem duas assinaturas juntas. A seguinte só começa quando a anterior foi confirmada na rede (`active`) ou terminou em erro (v1.7): as duas usam a mesma carteira, e a do produtor montada antes de a do comprador entrar no ledger tentaria criar a conta de novo.                                                                                                                                   |
| R8  | Campos: Estado e as listas do pedido de informações em lista nativa com o visual do Campo de texto; o tipo de documento é uma lista de opções na própria tela (v1.8, R10); nascimento digitado com máscara DD/MM/AAAA; CPF com os dígitos verificadores conferidos no navegador; telefone enviado em formato internacional (+55); só documentos brasileiros (RG, CNH ou passaporte brasileiro); selfie só JPG ou PNG; o botão de arquivo diz "Escolher" também no celular. Documentos avisa isso na descrição (v1.7). |
| R9  | O Recebimento no celular tem a raiz da aba (as etapas e o resultado) e páginas internas para Termos, Seus dados e Documentos (`/producer/receiving/terms`, `/data`, `/documents`), com voltar e sem abas; a trilha "Perfil e conta" do desktop sai, porque Recebimento é item da navegação. As mesmas rotas valem no desktop, que mostra a lista e a etapa em cada uma (v1.7).                                                                                                                                        |
| R10 | Formulário cabe na tela sem rolar, em passos curtos (padrão de usabilidade do guia de design, 30/10/2026): Seus dados em 3 passos (quem é você, telefone, endereço), Documentos uma tela por item (escolher, frente, verso, selfie, conferir e enviar) e o pedido de informações uma pergunta por tela, que no celular abre como página interna (`/producer/receiving/rfi`). O CEP preenche rua, cidade e estado pelo ViaCEP, consultado do navegador: só o CEP sai.                                                  |

### Decisões da 15E (23/12/2026)

Desde 18/12/2026 a BlindPay recusa o cadastro de um brasileiro sem estes dados
([exigências](https://blindpay.com/docs/kb/brazil-onboarding-requirements)). O Access não enviava
nenhum, e o primeiro envio real, em 23/12/2026, foi recusado.

| #   | Decisão                                                                                                                                                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R11 | O formulário continua no Access. A alternativa, a página de cadastro da BlindPay, acompanharia as exigências sozinha, mas tiraria o produtor do app, perderia o preenchimento depois de uma recusa (R2) e ligaria o cadastro ao produtor por um link que serve mais de uma vez. |
| R12 | Seus dados passa a 5 passos (R10): o 4 pergunta ocupação e renda por ano; o 5, quanto espera receber por mês, de onde vem o dinheiro e como formou o patrimônio. Todas são listas, sem resposta marcada de início: a declaração é do produtor.                                  |
| R13 | O número do documento é pedido junto da escolha do documento, e o comprovante de endereço ganha uma tela depois da selfie, com o tipo e o arquivo. Substitui a P2.                                                                                                              |
| R14 | Nacionalidade e finalidade da conta não viram pergunta: são sempre "brasileira" e "receber por produtos e serviços", e o produtor as confirma no aviso de "Enviar para verificação". Quem não é brasileiro fica fora do piloto.                                                 |
| R15 | O passo 5 avisa que pessoa física recebe até US$ 10 mil por mês, o limite da BlindPay para brasileiros no KYC Standard. O Access ainda não acompanha esse limite nas vendas: quem espera vender mais precisa do cadastro de empresa.                                            |

### Decisões da 15F (24/12/2026)

O Painel no desenho aprovado no protótipo de 24/12/2026. Substitui, no Painel, a N6 (os cartões de
número) e o menu de período; a tabela de eventos fica só em Eventos.

| #   | Decisão                                                                                                                                                                                                                                                                                                                                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| L1  | **Um gráfico, dois números:** tocar em Vendas ou Ingressos troca o que o gráfico mostra (barras, escala, média e leitura). O período (7, 30 ou 90 dias) fica ao lado, à vista.                                                                                                                                                                                                          |
| L2  | **O próximo evento em destaque:** o cartaz inteiro, a luz da capa em volta e o arco da marca, que se enche com o que já foi vendido. Com a porta aberta, quem entrou toma o lugar das vendas (SPEC-009 §9).                                                                                                                                                                             |
| L3  | **Ao vivo:** com o Painel aberto e à vista, as vendas e os eventos são relidos a cada 30 s, e na hora em que a pessoa volta à aba. Uma leitura que falha não tira nada da tela: a próxima tenta de novo.                                                                                                                                                                                |
| L4  | **A venda que chega se vê:** o total sobe com "+ R$ 240" ao lado, a barra de hoje cresce e é lida por 3 s, o arco avança e a linha nova entra no topo da lista. Um leitor de tela ouve "Nova venda". Com menos movimento pedido, os números só mudam.                                                                                                                                   |
| L5  | **Antes de poder vender:** o arco mostra quantas etapas estão prontas, e só a etapa de agora tem botão.                                                                                                                                                                                                                                                                                 |
| L6  | **Sem a tabela:** no lugar dela, "Outros eventos", até 3: os outros à venda e os rascunhos, do mais próximo ao mais distante, com "Ver todos". Só com rascunhos, o título é "Rascunhos"; sem nenhum, a lista não aparece.                                                                                                                                                               |
| L7  | **Antes da primeira venda**, os arcos da marca ficam no lugar do gráfico, com o convite do que fazer agora (§6). Quem já vendeu e não vendeu no período vê o gráfico zerado.                                                                                                                                                                                                            |
| L8  | **Sem mudança na API.** "N ingressos vendidos hoje" é o último dia de `daily`; a capa de uma venda recente é a do evento de mesmo nome, e sem ele, a arte da marca.                                                                                                                                                                                                                     |
| L9  | Substituída pela L10.                                                                                                                                                                                                                                                                                                                                                                   |
| L10 | **Barra lateral plana (26/12/2026):** encosta na borda da janela, ocupa a altura toda e se separa da página só pelo tom (`bg/surface`), sem contorno, vidro nem sombra. Item escolhido em fundo neutro com o ícone preenchido; a contagem é só o número. Aberta, o botão de recolher fica na ponta da linha do logo; recolhida, uma aba sai da mesma borda, sempre à vista, para abrir. |

### Decisões da 15G (26/12/2026)

Criar e cuidar de um evento no desenho aprovado no protótipo de 26/12/2026. Substitui, nas telas do
evento e na lista de Eventos, a E4 e a E5; a E6 e a E7 continuam valendo.

| #   | Decisão                                                                                                                                                                                                                                               |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | **Seis perguntas, uma contagem só:** nome, quando, onde, capa, ingressos e sobre. Local e lotação viram uma pergunta; "Etapa 2 de 3" com "3 de 4" dentro acaba. O rascunho nasce na terceira.                                                         |
| C2  | **O evento se forma na tela:** um cartaz começa em ossos e ganha nome, categoria, data, lugar, capa e preço conforme a pessoa responde. No desktop, ao lado da pergunta; no celular, numa fita acima dela.                                            |
| C3  | **Data no calendário,** com os horários de meia em meia hora numa faixa para tocar; a hora também se digita. Uma lente mostra se o toque preenche o início ou o término, que é opcional. Término antes da hora do início cai no dia seguinte sozinho. |
| C4  | **A capa é enviada no próprio cartaz,** que cresce até virar o campo de envio. A imagem sobe com o progresso; depois de enviada, a tela mostra onde ela aparece (no site, na página do evento e no ingresso).                                         |
| C5  | **Tipo de ingresso é um ingresso com canhoto.** Uma barra mostra quanto da lotação os tipos já ocupam. Na janela, o ingresso é visto enquanto se escreve, e "Usar os N que cabem" preenche a quantidade.                                              |
| C6  | **O botão diz o que vai acontecer:** "Criar rascunho" na terceira pergunta, "Deixar para depois" numa pergunta opcional ainda vazia, "Concluir" na última. "Terminar depois" leva a Rascunhos.                                                        |
| C7  | **A página do evento é o evento,** não uma lista de seções: a capa, o nome, quando, onde, a lotação, os ingressos e os textos. Cada parte se edita tocando nela, com o lápis à vista.                                                                 |
| C8  | **A edição abre por cima,** em janela no desktop e em folha no celular, no mesmo endereço de antes (`?editar=`). A parte que mudou se acende por um instante.                                                                                         |
| C9  | **O arco conta o que está pronto,** de seis itens, e a lista mostra só o que falta, com a ação que resolve. No celular, uma barra traz o arco e o próximo passo.                                                                                      |
| C10 | **Publicar pede confirmação também no desktop,** porque não dá para desfazer.                                                                                                                                                                         |
| C11 | **Publicar é uma cena:** o arco corre enquanto a API responde, fecha-se em volta do cartaz, a luz da capa toma a tela e aparece "Seu evento está no ar", com o link.                                                                                  |
| C12 | **Eventos em linhas com cartaz,** no lugar da tabela, como no Painel. As ações (Editar, Ver página, Copiar link) continuam no "⋯".                                                                                                                    |
| C13 | **Sem mudança na API.** O `POST /api/events` já aceita local, cidade e endereço.                                                                                                                                                                      |

### Decisões da 15D (01/11/2026)

| #   | Decisão                                                                                                                                                                                                                                                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| E4  | Evento em passos curtos, sem rolar (o padrão da R10): o rascunho nasce em 3 passos (nome e categoria, data e horário, capacidade) e os detalhes seguem em 4 (local, capa, tipos de ingresso, descrição e reembolso), cada um gravado no "Continuar" e podendo ficar para depois. Substitui o editor de página única.                                   |
| E5  | A página do evento é o resumo por seção, com "Editar" em cada uma, e a publicação: no desktop, o cartão "Publicação" ao lado; no celular, "Publicar evento" na barra de baixo abre a confirmação numa folha. O publicado segue no mesmo resumo, editável dentro da SPEC-004 §5, com "À venda" e "Vendas".                                              |
| E6  | O requisito da verificação diz o estado do produtor e, quando há o que fazer, leva ao Recebimento (§6).                                                                                                                                                                                                                                                |
| E7  | Na página pública do evento no celular, a capa entra num cartão 16:9 com cantos arredondados abaixo da barra superior, como o cartaz do desktop; sem capa, a arte da marca. A capa se troca, mas não se remove pela interface; o resumo mostra a miniatura e "Enviada", porque a API não guarda o nome do arquivo. Apagar e cancelar seguem fora (P6). |

## 4. Entregas

### Decisões da 15H (26/12/2026)

O Recebimento no desenho aprovado, em duas entregas: a tela principal (F1 a F6, protótipo de 26/12/2026) e,
depois, os formulários (termos, seus dados, documentos e o pedido de informações), uma pergunta por tela.

| #   | Decisão                                                                                                                                                                                                                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | **Um arco de cinco partes, uma por etapa,** com "N de 5 etapas prontas". A parte pronta acende; a etapa atual pulsa; a que está a caminho tem uma luz que corre; o pedido da BlindPay é `bg/warning`, e a recusa ou a falha, `bg/danger`. Com as cinco, o arco se completa e aparece o visto.                                                                             |
| F2  | **`/producer/receiving` é sempre o resumo,** também no desktop: o que falta e um botão só. O formulário abre em `/terms`, `/data`, `/documents` ou `/rfi`, com "Voltar" desde o primeiro passo. Emenda a R9.                                                                                                                                                              |
| F3  | **Enquanto a BlindPay analisa,** aparece o rascunho mais próximo do produtor, com "Abrir rascunho"; sem rascunho, "Criar evento".                                                                                                                                                                                                                                         |
| F4  | _Substituída pela SPEC-011 §7 (o saldo e os saques)._ **Pronto,** a lista de etapas sai e entra "Como o dinheiro chega": quem compra paga por Pix, a BlindPay processa, cai na conta de recebimento.                                                                                                                                                                      |
| F5  | _Agora no cartão do dólar digital (SPEC-011 §7)._ **O limite de pessoa física** (US$ 10 mil por mês, R15) fica à vista no Pronto.                                                                                                                                                                                                                                         |
| F6  | **Sem mudança na API** nem nas regras da verificação. "Em análise" deixa de ser amarelo: a cor fica para o que pede uma resposta.                                                                                                                                                                                                                                         |
| F7  | **Uma pergunta por tela, em tela aberta** (protótipo dos formulários, 26/12/2026): voltar, o nome da etapa, o progresso em partes que levam de volta às perguntas já respondidas, a pergunta em destaque e um botão. No desktop, "Sair" volta ao resumo sem perder o preenchido; no celular, o botão fica fixo embaixo. Substitui o cartão com a lista de etapas ao lado. |
| F8  | **Seus dados em 8 perguntas:** quem é você; celular; onde mora; o que faz; quanto ganha por ano; quanto espera receber por mês; de onde vem o dinheiro; como formou o patrimônio. Emenda a R10 e a R12 nos passos; as opções e os valores enviados são os mesmos.                                                                                                         |
| F9  | **As opções ficam à vista e se escolhem com um toque,** sem lista nativa. A exceção é o Estado, que só aparece quando o CEP não é encontrado: com o CEP achado, cidade e estado viram uma linha de texto. Nada vem marcado (R12).                                                                                                                                         |
| F10 | **"Continuar" está sempre ativo** e diz o que falta: "Preencha este campo.", "Escolha uma opção.", "Digite os 8 números do CEP.", "Escolha um arquivo." e "Espere o envio terminar.". O foco vai para o primeiro campo a corrigir.                                                                                                                                        |
| F11 | **A ficha "Seu cadastro"** se preenche ao lado das perguntas quando há espaço: a selfie no arco, nome, CPF mascarado, nascimento, celular, cidade, ocupação e as miniaturas dos arquivos. Repete o que o produtor digitou e fica só na memória da página, como o resto (o Access não guarda).                                                                             |
| F12 | **O envio de arquivo tem a forma do documento:** a moldura do RG ou da CNH, o arco da selfie, a do comprovante. A imagem sobe conforme é enviada, com "Enviando N%"; depois, o visto e "Trocar". Um PDF aparece com o nome do arquivo, porque o navegador não o desenha. As imagens ficam na memória da página até o envio.                                               |
| F13 | **Confira e envie** resume em quatro linhas (quem é, onde mora, documento, comprovante), cada uma com "Corrigir". Depois de corrigir, "Continuar" volta à conferência; trocar o tipo de documento pede as fotos de novo, como antes (R13).                                                                                                                                |
| F14 | **Ao enviar,** a tela inteira mostra o arco com a verificação correndo, "Enviado para verificação" e "Ver o andamento", que abre o resumo. A resposta ao pedido da BlindPay tem a mesma cena, com "Resposta enviada".                                                                                                                                                     |
| F15 | **O pedido da BlindPay** usa a mesma moldura: a mensagem como ela escreveu, os campos dela e o prazo. Lista de até 12 opções fica à vista; acima disso, lista nativa. Sem mudança na API, nas validações e nos limites de arquivo.                                                                                                                                        |

| Parte | Conteúdo                                                                                                                                                                                          |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 15A   | Backend: tentativa atual na BlindPay, preço mínimo na visão do evento, vendidos e vendas por evento, resumo de vendas e vendas recentes; capa (R2), categoria e cidade no evento; base de cidades |
| 15B   | Esqueleto: layout do sistema, barra lateral, Barra de abas, conta (menu e folha), Painel (todos os estados), Eventos, Perfil do produtor, logo no tema                                            |
| 15C   | Criar perfil (focado) e Recebimento: conta de recebimento, termos, dados, documentos e resultados da verificação                                                                                  |
| 15D   | Evento: criar em passos (rascunho e detalhes), página do evento com edição por seção, tipos de ingresso, publicar e publicado; a capa no cartaz da página do evento (SPEC-016 S21)                |
| 15E   | Cadastro de brasileiro: ocupação, renda, movimentação, origem do dinheiro e do patrimônio, número do documento e comprovante de endereço, na API e nas telas (R11 a R15)                          |
| 15G   | Criar evento em seis perguntas com a prévia, a página do evento que se edita tocando nela, a cena da publicação e a lista com cartazes (C1 a C13)                                                 |
| 15F   | Painel ao vivo: um gráfico para dois números, o próximo evento com o arco, as vendas chegando, a configuração com o arco e os estados antes da primeira venda (L1 a L9)                           |
| 15H   | Recebimento no desenho aprovado: a tela principal (F1 a F6) e, depois, os formulários                                                                                                             |

Cada parte é um PR próprio, com a conferência visual 360/1440 registrada; a 15D vai em dois, o evento
no sistema do produtor e a capa no cartaz da página pública. Ordem: 15A → 15B → SPEC-016
16A (moldura do site) → SPEC-014 9D (Meus ingressos, já na moldura) → 15C → 15D → 15E → validação
real (§11). O resto da SPEC-016 vem depois da validação.

## 5. Telas, rotas e componentes

### 5.1 Esqueleto e Painel (página "App")

| Tela                                      | Rota                | Celular     | Desktop     |
| ----------------------------------------- | ------------------- | ----------- | ----------- |
| Painel                                    | `/producer`         | `291:2431`  | `284:1571`  |
| Painel no modo claro                      | `/producer`         | —           | `287:11368` |
| Menu da conta (desktop) / folha (celular) | sobreposição        | `293:2539`  | `288:11539` |
| Barra recolhida                           | —                   | —           | `288:11914` |
| Configuração pendente                     | `/producer`         | `298:4040`  | `298:3589`  |
| Primeiro evento (pronto, sem eventos)     | `/producer`         | `299:4266`  | `299:3865`  |
| Sem vendas ainda (evento à venda)         | `/producer`         | `650:12801` | `650:12559` |
| Vendas pausadas                           | `/producer`         | `297:3249`  | `297:2973`  |
| Pedido de informações                     | `/producer`         | `297:3789`  | `297:3517`  |
| Gráfico em Ingressos                      | `/producer`         | —           | `407:2745`  |
| Link copiado (Próximo evento)             | `/producer`         | —           | `410:16610` |
| Carregando o sistema                      | todas               | `430:17165` | `430:6770`  |
| Falha ao carregar o sistema               | todas               | `430:17265` | `430:17034` |
| Eventos                                   | `/producer/events`  | `307:3341`  | `307:2983`  |
| Eventos · Aba vazia                       | `/producer/events`  | `432:3813`  | `432:3428`  |
| Eventos · Busca sem resultado             | `/producer/events`  | —           | `432:3625`  |
| Eventos · Encerrados                      | `/producer/events`  | —           | `432:17453` |
| Eventos · Linha em hover                  | `/producer/events`  | —           | `437:16993` |
| Eventos · Ações ("⋯")                     | sobreposição        | —           | `410:2920`  |
| Perfil do produtor                        | `/producer/profile` | `300:4356`  | `300:4078`  |
| Perfil · Recebimento por estado           | `/producer/profile` | `433:17580` | `433:3828`  |

### 5.2 Criar perfil, Recebimento e Evento (página "Produtor")

| Tela                                                                         | Rota                                    | Celular     | Desktop              |
| ---------------------------------------------------------------------------- | --------------------------------------- | ----------- | -------------------- |
| Criar perfil (focado)                                                        | `/producer/start`                       | `305:5771`  | `303:4779`           |
| Criar perfil · Nome vazio                                                    | `/producer/start`                       | `519:9493`  | `498:3443`           |
| Criar perfil · Falha                                                         | `/producer/start`                       | `501:4639`  | `498:3500`           |
| Criar perfil · Nome com e-mail                                               | `/producer/start`                       | `656:13682` | `656:13621`          |
| Recebimento · Configuração (raiz, etapa Termos)                              | `/producer/receiving`                   | `501:5529`  | `698:20292`          |
| Recebimento · Configuração · Seus dados (raiz)                               | `/producer/receiving`                   | `520:5646`  | `698:20470`          |
| Recebimento · Configuração · Documentos (raiz)                               | `/producer/receiving`                   | `520:5797`  | `698:20648`          |
| Recebimento · Nova tentativa · Seus dados (raiz)                             | `/producer/receiving`                   | `520:5949`  | `698:20828`          |
| Recebimento · Termos                                                         | `/producer/receiving/terms`             | `708:26882` | `706:20868`          |
| Termos · Falha ao abrir (e Sem aceite)                                       | `/producer/receiving/terms`             | `708:26971` | `706:21123`          |
| Seus dados · 1 Quem é você                                                   | `/producer/receiving/data`              | `708:27067` | `706:21404`          |
| Seus dados · 1 Quem é você · Erros                                           | `/producer/receiving/data`              | `708:27197` | `706:21710`          |
| Seus dados · 1 Quem é você · Nova tentativa (e Sem os dados anteriores)      | `/producer/receiving/data`              | `708:27357` | `706:22032`          |
| Seus dados · 2 Celular                                                       | `/producer/receiving/data?passo=2`      | `708:27498` | `706:22367`          |
| Seus dados · 3 Endereço                                                      | `/producer/receiving/data?passo=3`      | `708:27588` | `706:22623`          |
| Seus dados · 3 Endereço · CEP não encontrado                                 | `/producer/receiving/data?passo=3`      | `708:27701` | `706:22917`          |
| Seus dados · 4 Ocupação                                                      | `/producer/receiving/data?passo=4`      | `708:27832` | `706:23245`          |
| Seus dados · 5 Renda por ano                                                 | `/producer/receiving/data?passo=5`      | `708:27968` | `706:23571`          |
| Seus dados · 6 Vendas por mês                                                | `/producer/receiving/data?passo=6`      | `708:28077` | `706:23864`          |
| Seus dados · 7 Origem do dinheiro                                            | `/producer/receiving/data?passo=7`      | `708:28193` | `706:24146`          |
| Seus dados · 8 Patrimônio                                                    | `/producer/receiving/data?passo=8`      | `708:28308` | `706:24427`          |
| Documentos · 1 Documento, com o número                                       | `/producer/receiving/documents`         | `708:28418` | `708:22701`          |
| Documentos · 2 Frente · Vazio                                                | `/producer/receiving/documents?passo=2` | `708:28531` | `708:23008`          |
| Documentos · 2 Frente · Enviando                                             | `/producer/receiving/documents?passo=2` | `708:28636` | `708:23278`          |
| Documentos · 2 Frente · Enviado                                              | `/producer/receiving/documents?passo=2` | `708:28731` | `708:23543`          |
| Documentos · 2 Frente · Erro no arquivo                                      | `/producer/receiving/documents?passo=2` | `708:28832` | `708:23817`          |
| Documentos · 3 Verso                                                         | `/producer/receiving/documents?passo=3` | `708:28943` | `708:24096`          |
| Documentos · 4 Selfie · Vazio                                                | `/producer/receiving/documents?passo=4` | `708:29045` | `708:24368`          |
| Documentos · 4 Selfie · Enviado                                              | `/producer/receiving/documents?passo=4` | `708:29147` | `708:24635`          |
| Documentos · 5 Comprovante de endereço                                       | `/producer/receiving/documents?passo=5` | `708:29249` | `708:24910`          |
| Documentos · 6 Confira e envie                                               | `/producer/receiving/documents?passo=6` | `708:29364` | `708:25190`          |
| Documentos · 6 Confira e envie · Falha no envio (em processamento, recusado) | `/producer/receiving/documents?passo=6` | `708:29479` | `708:25475`          |
| Documentos · Passaporte · 5 Confira e envie                                  | `/producer/receiving/documents?passo=5` | `708:29608` | `708:25794`          |
| Enviado para verificação                                                     | `/producer/receiving`                   | `708:30060` | `708:26804`          |
| Recebimento · Em análise                                                     | `/producer/receiving`                   | `302:4594`  | `301:3623`           |
| Em análise · Conta com erro                                                  | `/producer/receiving`                   | `520:8833`  | `520:9204`           |
| Recebimento · Pendência (aviso com Responder)                                | `/producer/receiving`                   | `545:10102` | `698:21006`          |
| Pendência · Carregando                                                       | `/producer/receiving`                   | `520:10861` | `520:10688` (`/rfi`) |
| Pendência · Falha ao carregar                                                | `/producer/receiving`                   | `520:11193` | `520:11010` (`/rfi`) |
| Pedido da BlindPay · Pergunta 1                                              | `/producer/receiving/rfi`               | `708:29721` | `708:26077`          |
| Pedido da BlindPay · Pergunta 1 · Erros                                      | `/producer/receiving/rfi`               | `708:29830` | `708:26309`          |
| Pedido da BlindPay · Pergunta 3 · Falha ao enviar                            | `/producer/receiving/rfi?passo=3`       | `708:29949` | `708:26553`          |
| Resposta enviada                                                             | `/producer/receiving`                   | `708:30090` | `708:26838`          |
| Pendência · Respondida                                                       | `/producer/receiving`                   | `501:5183`  | `499:4447`           |
| Pendência · Prazo encerrado                                                  | `/producer/receiving`                   | `520:11501` | `520:11360`          |
| Recebimento · Recusado                                                       | `/producer/receiving`                   | `302:4856`  | `301:4010`           |
| Recusado · Vários motivos                                                    | `/producer/receiving`                   | `501:5276`  | `499:4574`           |
| Recusado · Sem motivo                                                        | `/producer/receiving`                   | `520:11765` | `520:11627`          |
| Recusado · Falha ao carregar o motivo                                        | `/producer/receiving`                   | `520:12063` | `520:11888`          |
| Recebimento · Liberando                                                      | `/producer/receiving`                   | `302:4981`  | `301:4205`           |
| Liberando · Falha                                                            | `/producer/receiving`                   | `501:5323`  | `498:4144`           |
| Aprovada · Conta a caminho                                                   | `/producer/receiving`                   | `501:5385`  | `498:4248`           |
| Recebimento · Pronto                                                         | `/producer/receiving`                   | `302:5084`  | `301:4372`           |
| Recebimento · Conta com erro                                                 | `/producer/receiving`                   | `302:5193`  | `301:4545`           |
| Evento · Novo · 1 Nome                                                       | `/producer/events/new`                  | `681:15339` | `681:13662`          |
| Novo · 1 Nome · Erros                                                        | `/producer/events/new`                  | `681:15505` | `681:13937`          |
| Evento · Novo · 2 Quando                                                     | `/producer/events/new?passo=2`          | `681:15677` | `681:14192`          |
| Novo · 2 Quando · Início no passado                                          | `/producer/events/new?passo=2`          | `681:15955` | `681:14593`          |
| Evento · Novo · 3 Onde                                                       | `/producer/events/new?passo=3`          | `681:16164` | `681:14921`          |
| Novo · 3 Onde · Buscando a cidade                                            | `/producer/events/new?passo=3`          | `681:16284` | `681:15126`          |
| Evento · Novo · 4 Capa                                                       | `/producer/events/[id]/details`         | `682:17335` | `682:15780`          |
| Novo · 4 Capa · Enviando                                                     | `/producer/events/[id]/details`         | `682:17415` | `682:15940`          |
| Novo · 4 Capa · Enviada                                                      | `/producer/events/[id]/details`         | `682:17488` | `682:16081`          |
| Novo · 4 Capa · Erro no arquivo                                              | `/producer/events/[id]/details`         | `682:17593` | `682:16254`          |
| Evento · Novo · 5 Ingressos · Vazio                                          | `/producer/events/[id]/details?passo=2` | `682:17673` | `682:16402`          |
| Evento · Novo · 5 Ingressos                                                  | `/producer/events/[id]/details?passo=2` | `682:17734` | `682:16547`          |
| Evento · Tipo de ingresso                                                    | sobreposição                            | `682:17827` | `682:16722`          |
| Tipo de ingresso · Erros                                                     | sobreposição                            | `682:17959` | `682:16954`          |
| Evento · Novo · 6 Sobre                                                      | `/producer/events/[id]/details?passo=3` | `682:18101` | `682:17184`          |
| Evento · Rascunho incompleto                                                 | `/producer/events/[id]`                 | `683:18916` | `683:17371`          |
| Rascunho incompleto · O que falta                                            | `/producer/events/[id]`                 | `686:26681` | no cartão            |
| Evento · Rascunho                                                            | `/producer/events/[id]`                 | `683:19071` | `683:17623`          |
| Evento · Verificação em análise                                              | `/producer/events/[id]`                 | `683:19210` | `683:17811`          |
| Evento · Editar uma parte (Data e horário)                                   | `/producer/events/[id]?editar=data`     | `683:19349` | `683:18008`          |
| Evento · Publicar (confirmação)                                              | sobreposição                            | `683:19669` | `683:18397`          |
| Evento · Publicando                                                          | sobreposição                            | `683:19828` | `683:18611`          |
| Evento · No ar                                                               | sobreposição                            | `683:19867` | `683:18637`          |
| Evento · Publicado                                                           | `/producer/events/[id]`                 | `683:19939` | `683:18704`          |
| Página do evento com a capa (Compra e Site público)                          | `/e/[slug]`                             | `600:3351`  | `387:4114`           |

### 5.3 Componentes

| Figma (página)                                                | Código (shadcn/ui, adaptado)                                  |
| ------------------------------------------------------------- | ------------------------------------------------------------- |
| Barra lateral (Barra lateral)                                 | `Sidebar`, `SidebarHeader`, `SidebarContent`, `SidebarFooter` |
| Item de navegação                                             | `SidebarMenuButton` (+ `SidebarMenuBadge`, tooltip recolhido) |
| Conta na barra lateral, Menu da conta (Painel), Item de menu  | `NavUser`: `DropdownMenu`, `DropdownMenuItem`                 |
| Botão da barra lateral                                        | `SidebarTrigger`                                              |
| Avatar, Tendência (Avatar e indicadores)                      | `Avatar`, `Badge`                                             |
| Aba de seção, Progresso                                       | `Tabs` (linha), `Progress`                                    |
| Arco de progresso, Arcos da primeira venda (Stat Card)        | `ArchProgress`, `OpenArches`                                  |
| Número do gráfico, Período (Stat Card)                        | `MetricChoice` (Toggle Group), `ChoiceRow` S                  |
| Próximo evento, Etapa da configuração (Stat Card)             | `NextEventCard`, `DraftCard`, `SetupCard`                     |
| Etapa (Etapas)                                                | composição com `Button`                                       |
| Área de texto (Campo de texto)                                | `Textarea`                                                    |
| Envio de arquivo e Envio da capa (Envio de arquivo)           | `<input type="file">` com `Button`; a capa com prévia         |
| Cabeçalho da folha, Barra de ações (Folha)                    | `Drawer` (vaul) e barra fixa de vidro                         |
| Progresso da criação, Prévia do evento (Criar evento)         | `StepSegments`, `EventPreview`                                |
| Nome do evento, Opção de categoria, Lotação (Criar evento)    | `TitleField`, `CategoryOption`, `NumberStepper`               |
| Começa e termina, Calendário, Faixa de horários               | `SchedulePicker`: `Calendar` (react-day-picker) e `TimeStrip` |
| Envio da capa, Onde a capa aparece (Criar evento)             | `CoverField`, `CoverPlaces`                                   |
| Tipo de ingresso, Lugares (Criar evento)                      | `TicketTypePass`, `SeatsBar`                                  |
| Parte do evento, Publicação, Barra do evento, Evento na lista | `EventPart`, `PublicationCard`, `EventBar`, `EventRow`        |

Ícones Lucide novos: `upload`, `file-text`, `pencil`, `external-link`, `trash-2`, `layout-grid`,
`wallet`, `panel-left`, `chevrons-up-down`, `arrow-up`, `arrow-down`, `link` e os das categorias
(`music`, `party-popper`, `drama`, `mic`, `trophy`, `tent`, `baby`, `graduation-cap`, `utensils`);
preenchidos das abas: `layout-grid-fill`, `calendar-fill`, `wallet-fill`.

## 6. Comportamento

### Esqueleto

- **Layout do sistema:** exige sessão; sem ela, a identificação da SPEC-014 com `origin: "login"`,
  voltando à página pedida. Sem perfil de produtor (`GET /api/producers/me` → `404
producer_not_found`), vai para `/producer/start`. A barra lateral guarda aberta ou recolhida no
  navegador (cookie do `SidebarProvider`).
- **Estado do produtor:** `GET /api/producers/me`, relido a cada 10 s enquanto alguma etapa espera
  (D-17): análise da BlindPay, conta de recebimento a caminho na rede ou carteira sendo registrada.
- **Carregando e falha:** enquanto sessão, produtor e eventos carregam, a navegação aparece e a conta
  e a página ficam em esqueleto; se a API não responde, "Sem conexão" (o aviso do checkout) e
  "Tentar de novo".
- **Conta:** o menu (desktop) e a folha (celular) levam a `/producer/profile`, `/me/tickets` e `/`;
  "Sair" encerra a sessão Privy e volta ao Início do site.
- **Painel:** com perfil e sem `ready`, a configuração: o arco com "2 de 5 etapas", a etapa de agora
  com "Continuar", que leva ao Recebimento, e a lista das etapas. Ao lado, o rascunho mais próximo, com
  "Continuar" (abre o evento) e "Criar outro"; sem rascunho, "Monte seu primeiro evento". Uma etapa em
  análise ou a caminho não tem botão; uma que falhou tem "Ver detalhes".
- **Painel de quem pode vender:** os dois números com a tendência, o gráfico (SPEC-018, 18B), o
  próximo evento, os outros eventos e as últimas 4 vendas. O topo diz o dia e, quando houve venda,
  "5 ingressos vendidos hoje" ("5 ingressos hoje" no celular, onde "Criar evento" vira um botão
  redondo). Avisos no topo: `compliance_request` com evento publicado → "Vendas pausadas" (erro), e a
  linha "Agora: Vendas pausadas" no próximo evento; `approved_rfi` → "A BlindPay pediu informações"
  (atenção); primeira visita depois da aprovação → "Tudo pronto para vender" (sucesso, dispensável).
  Miniaturas usam a capa; sem capa, a arte da marca.
- **Período:** 7, 30 ou 90 dias (30 por padrão); a tendência compara com o período anterior de mesma
  duração e some quando ele não teve venda. Trocar o período ou o número refaz o gráfico; as duas
  escolhas valem enquanto o Painel está aberto.
- **Antes da primeira venda (L7):** o que falta decide o convite.

  | Situação                   | No lugar do gráfico                                                                                                                           | Ao lado                          |
  | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
  | Nenhum evento              | "Crie seu primeiro evento", com o texto de Eventos e "Criar evento"                                                                           | — (o cartão ocupa a linha)       |
  | Só rascunhos               | "A primeira venda aparece aqui": "Publique seu evento para começar a vender."                                                                 | O rascunho, com "Continuar"      |
  | À venda, sem nenhuma venda | "A primeira venda aparece aqui": "Na hora em que o Pix cair. Mande o link do evento para quem você quer ver lá.", com "Copiar link do evento" | O próximo evento, com 0% vendido |

  "Últimas vendas" fica com "Nenhuma ainda. Cada venda entra aqui na hora." enquanto há evento à venda.
  Quem já vendeu e não tem próximo evento vê o rascunho mais próximo ou, sem ele, "Crie o próximo
  evento".

- **Eventos:** abas À venda, Rascunhos e Encerrados (encerrado: `endsAt`, ou `startsAt`, no
  passado), busca por nome no navegador. Cada evento é uma linha com o cartaz (C12): nome, data e
  lugar, vendidos com a barra e a receita; o rascunho mostra o Status no lugar das vendas. O publicado
  que já aconteceu mostra o Status Encerrado; o cancelado, Cancelado. A linha inteira abre o evento, e o
  cartaz tocado cresce até a capa da página; o "⋯" tem Editar e, no publicado, Ver página e Copiar link
  ("Link copiado"). Cada aba vazia e a busca sem resultado têm o seu texto; sem nenhum evento, "Crie
  seu primeiro evento".
- **Perfil do produtor:** nome público (só leitura) e o resumo do Recebimento por estado
  (configuração pendente, em análise, pedido de informações, recusado, liberando, pronto), com "Ver
  detalhes". No celular, página interna com voltar.
- **Tema:** segue o sistema (claro ou escuro), com os tokens dos dois modos.

### Criar perfil e Recebimento (KYC Standard, pessoa física)

- **Criar perfil:** tela focada (N5), com as etapas Perfil, Recebimento e Evento no cartão. Acima do
  nome, a conta em uso ("Você está na conta voce@email.com") e "Usar outra conta", que sai dela e abre a
  identificação na mesma tela: quem entra com uma conta que já tem perfil segue para o Painel (N9).
  `POST /api/producers` com `displayName`; em seguida, sem esperar o produtor, a
  configuração Stellar: `POST /api/producers/onboarding/stellar/activate`; em `signing`, o navegador
  assina o `hashToSign` com `signRawHash` e envia a `.../stellar/activate/signature` (o fluxo da
  conta do comprador, D-28); em `409 activation_signature_stale`, prepara e assina de novo uma vez.
  Pronto o perfil, entra no sistema, no Recebimento. Quem já tem perfil e abre `/producer/start`
  (pelo "Vender ingressos" do site ou pela URL) vai para `/producer`.
- **Rotas (R9, v1.7):** as mesmas no desktop e no celular. `/producer/receiving` mostra a etapa
  atual ou o resultado, com o arco, a ação e a lista das etapas ao lado (no celular, abaixo) (F1, F2); `/terms`, `/data`, `/documents` e `/rfi` mostram a
  etapa em tela aberta, sem a lista (F7; no celular, página interna, sem as abas). Os passos de cada etapa usam `?passo=N` com
  entrada no histórico, para o voltar do navegador e do celular voltar um passo sem perder o que foi
  preenchido (R10). Uma etapa ou passo ainda não liberado, ou depois do envio, volta para o primeiro
  pendente; recarregar sem os dados na memória volta para o começo de `/data`.
- **Etapas:** Conta de recebimento, Termos da BlindPay, Seus dados, Documentos e Verificação, em
  linha do tempo (Etapa), só no resumo: ao lado no desktop, abaixo no celular. Dentro de uma etapa, o
  progresso é o das perguntas dela, com "N de M" no celular (F7).
- **Conta de recebimento:** "Preparando…" até `stellar.status` ficar ativo. Um erro passageiro, depois
  do limite da retomada (R6), vira o toast "Conta de recebimento" com "Tentar de novo", sem bloquear a
  verificação (D-23); `failed` vira a Conta com erro (R3).
- **Termos:** `POST /api/producers/onboarding/tos` com `redirectUrl` = a origem do web +
  `/producer/receiving/data` (v1.7; a API devolve `{ url }` da BlindPay); volta com `tos_id` na URL,
  que fica no `sessionStorage` até a submissão e sai da URL. Voltar sem `tos_id` é Termos · Sem aceite.
- **Seus dados**, em 8 perguntas (R10, R12, F8): (1) nome, sobrenome, CPF (`taxId`) e nascimento; (2) celular;
  (3) endereço no Brasil: o CEP primeiro, e o ViaCEP (`viacep.com.br/ws/<cep>/json/`, do navegador)
  preenche rua, cidade e estado; o produtor completa número e complemento. CEP não encontrado ou
  consulta que falha mostra o aviso e os campos vazios para preencher à mão. Rua e número formam o
  `addressLine1`; o bairro do ViaCEP não é enviado, porque a BlindPay não o pede; `country: "BR"`;
  (4) ocupação; (5) renda por ano; (6) quanto espera receber por mês, com o aviso do limite (R15);
  (7) de onde vem o dinheiro; (8) como formou o patrimônio, com as opções da tabela "Listas da 15E"
  à vista e, sem resposta, "Escolha uma opção." (F9, F10).
  Validação ao sair do campo: CPF pelos dígitos ("CPF inválido. Confira os números."); nascimento,
  uma data real, no passado e a partir de 1900 ("Data inválida. Use DD/MM/AAAA."), sem regra de
  idade no Access: a elegibilidade é da verificação da BlindPay; telefone com DDD ("Telefone
  inválido. Use DDD e número."). Os dados ficam só na memória da página até o envio; recarregar
  volta ao começo. Na nova tentativa, vêm preenchidos com o `draft` (R2).
- **Documentos**, uma tela por item (R10, R13): escolher o tipo (RG → `ID_CARD`, CNH → `DRIVERS`,
  Passaporte → `PASSPORT`) e digitar o número dele ("Número do RG", "Número de registro da CNH",
  "Número do passaporte"; trocar o tipo limpa o número), frente, verso (RG e CNH), selfie,
  comprovante de endereço (tipo e arquivo, com as regras dos documentos) e conferir e enviar. Cada arquivo é
  enviado ao ser escolhido (`POST .../files`): PDF até 3 MB e fotos em JPG ou PNG, reduzidas no
  navegador quando passam de 3 MB (R5); a selfie só aceita foto (R8). No celular, "Escolher" abre a
  câmera ou a galeria. "Enviar para verificação", na conferência, chama `POST .../customer`
  (`type: "individual"`, `kycType: "standard"`).
- **Conferência no celular (15E):** com um aviso de envio que não foi, a frase de confirmação cede o
  lugar, para a tela caber sem rolar (R10); o produtor já a confirmou no envio que falhou. No desktop
  ela continua.
- **Listas da 15E** (o texto da tela e o valor enviado):

| Campo                                                        | Opções                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ocupação (`occupation`)                                      | Emprego em empresa `Employee`; Serviço público `Public servant`; Negócio próprio ou autônomo `Business owner or self-employed`; Estudante `Student`; Aposentadoria `Retired`; Sem trabalho no momento `Unemployed`                                                                                                                                                                                                                                                                                    |
| Renda por ano (`estimatedAnnualRevenue`)                     | Até US$ 100 mil `0_99999`; De US$ 100 mil a US$ 1 milhão `100000_999999`; De US$ 1 milhão a US$ 10 milhões `1000000_9999999`; De US$ 10 milhões a US$ 50 milhões `10000000_49999999`; De US$ 50 milhões a US$ 250 milhões `50000000_249999999`; Mais de US$ 250 milhões `250000000_plus`                                                                                                                                                                                                              |
| Quanto você espera receber por mês (`expectedMonthlyVolume`) | Até US$ 1 mil `under_1k`; De US$ 1 mil a US$ 5 mil `1k_5k`; De US$ 5 mil a US$ 10 mil `5k_10k`. As faixas acima do limite da R15 não aparecem                                                                                                                                                                                                                                                                                                                                                         |
| De onde vem o dinheiro (`sourceOfFundsDocType`)              | Renda do meu negócio `business_income`; Salário `salary`; Rendimento de investimentos `investment_proceeds`; Venda de ações ou títulos `esops`; Venda de bens ou imóveis `sale_of_assets_real_estate`; Poupança `savings`; Aposentadoria ou pensão `pension_retirement`; Benefício do governo `government_benefits`; Herança `inheritance`; Doação `gifts`; Empréstimo para investir `investment_loans`. Fora da lista: dinheiro de outra pessoa (proibido pela regra anti-nesting, RN-009) e apostas |
| Como você formou seu patrimônio (`sourceOfWealth`)           | Salário `salary_or_wages`; Lucros de empresa `business_dividends_or_profits`; Pró-labore `pro_labore`; Investimentos `investments`; Venda de bens `asset_sales`; Poupança `savings`; Herança `inheritance`; Comissões ou direitos autorais `affiliate_or_royalty_income`                                                                                                                                                                                                                              |
| Tipo de comprovante (`proofOfAddressDocType`)                | Conta de luz, água ou internet `UTILITY_BILL`; Extrato bancário `BANK_STATEMENT`; Contrato de aluguel `RENTAL_AGREEMENT`; Documento de imposto `TAX_DOCUMENT`; Correspondência do governo `GOVERNMENT_CORRESPONDENCE`                                                                                                                                                                                                                                                                                 |

- **Resultados**, por `GET /api/producers/me` (no celular, a raiz da aba Recebimento):

| Estado da API                                                             | Tela                       | O que acontece                                                                                                              |
| ------------------------------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `compliance.status` `verifying`                                           | Em análise                 | "Criar evento" leva ao rascunho                                                                                             |
| `compliance.status` `compliance_request` ou `approved_rfi` com RFI aberto | Pendência                  | Seções do RFI (`GET .../rfi`) com o texto da compliance como veio; resposta única (`POST .../rfi`)                          |
| `compliance.status` `rejected`                                            | Recusado                   | Motivo lido na hora (15A), como na R4; "Corrigir e enviar de novo" repassa pelos Termos e reabre Seus dados preenchido (R2) |
| `stellar.status` `failed`                                                 | Conta com erro             | "Tentar de novo" prepara a conta de novo e pede a assinatura (R3); em análise, o aviso fica acima do resultado              |
| verificação operacional e `stellar.status` ainda não `active`             | Aprovada · Conta a caminho | Texto de espera; a retomada (R6) conclui a conta                                                                            |
| `onboardingStatus` `wallet_registration_pending`                          | Liberando recebimento      | O app chama `.../stellar/activate` de novo para registrar a carteira `bw_...`                                               |
| `onboardingStatus` `ready`                                                | Pronto                     | "Criar evento"                                                                                                              |

- **Campos do RFI**, uma seção por tela (R10), com "Pergunta N de M"; a última envia a resposta
  inteira de uma vez. A raiz mostra o prazo e "Responder", que abre
  `/producer/receiving/rfi`. Cada seção mostra `title` e `description` sem alteração; campo com `items` vira
  opções à vista (até 12; acima, lista, F15); campo de arquivo (chave terminada em `_file` ou `_files`, ou `multiple: true`) vira Envio de
  arquivo; os demais, Campo de texto. `required` e `regex` validam antes do envio; o prazo vem de
  `expiresAt`. O `status` do RFI decide a tela: `pending`, Pendência; `submitted`, Respondida;
  `expired`, Prazo encerrado; sem RFI (`null` ou `cancelled`), Em análise, ou o resultado
  operacional no `approved_rfi`. Depois de responder, a Respondida fica na tela até a BlindPay mudar
  o status (a leitura do pedido passa a responder `404`), relendo o produtor a cada 10 s. No
  `approved_rfi`, as vendas continuam: o aviso diz "As vendas continuam enquanto isso." em vez de
  "Sem resposta, a verificação é recusada.". Limitações conhecidas: campo de vários arquivos aceita
  um (o produtor junta as páginas num PDF), e o link de modelo que a BlindPay pode anexar à seção
  (`supporting_document`) não aparece.
- **Erros da API → tela (v1.7):**
  - `POST /api/producers`: `400 invalid_producer_profile` vira o erro do campo ("Escreva o nome que
    vai aparecer para quem compra."); um e-mail no nome é barrado antes do envio, com "E-mail não serve
    aqui. Escreva o nome que o público vê." (N9); `409 producer_already_exists` leva a `/producer`; falha de rede
    e `5xx`, Criar perfil · Falha.
  - `POST .../tos`: falha de rede, `503` e `422 terms_session_failed` viram Termos · Falha ao abrir.
  - `POST .../files`: tipo e tamanho são conferidos antes do envio. PDF acima de 3 MB e `413`
    viram Erro no arquivo ("PDF maior que 3 MB. Escolha outro arquivo."); arquivo vazio e `400
invalid_onboarding_file`, "Não deu para usar este arquivo. Escolha outro."; tipo fora da lista,
    Tipo de arquivo ("A selfie precisa ser uma foto em JPG ou PNG.";
    na frente e no verso, "O documento precisa ser PDF, JPG ou PNG."); `422 document_upload_failed`,
    "A BlindPay não aceitou este arquivo. Escolha outro."; foto que o navegador não consegue reduzir,
    "Não deu para usar esta foto. Escolha outra."; falha de rede e `503`, Falha no arquivo.
  - `POST .../customer`: `409 customer_attempt_already_active` vira Envio em processamento; `422
customer_creation_failed`, `422 customer_attempt_failed` e `400 invalid_onboarding_input`, Envio
    recusado ("Revisar dados" volta a Seus dados); falha de rede e `503`, Falha no envio, e "Tentar
    de novo" repete o mesmo envio, com a mesma chave.
  - `GET .../customer`: falha vira Recusado · Falha ao carregar o motivo e, na nova tentativa, Seus
    dados · Sem os dados anteriores; sem avisos, Recusado · Sem motivo.
  - `GET .../rfi`: enquanto carrega, Pendência · Carregando; na falha, Pendência · Falha ao
    carregar. `POST .../rfi`: `required`, `regex` e `400 invalid_rfi_response` viram o erro do campo
    (Campos e Formato); `404 rfi_not_found` relê o RFI; falha de rede, `503` e `422
rfi_submission_failed`, Falha ao enviar.
  - `.../stellar/activate`: `502 stellar_activation_failed` vira a Conta com erro; `503`, a retomada
    tenta de novo (R6); `409 activation_signature_stale` prepara e assina de novo uma vez. No registro
    da carteira, `502 blindpay_wallet_registration_failed` vira Liberando · Falha na hora, e `503`,
    depois das tentativas da retomada (R6).

### Evento

- **Rotas e perguntas (C1):** `/producer/events/new` faz as três primeiras (`?passo=2` e `?passo=3`) e
  cria o rascunho; `/producer/events/[id]/details` faz as três últimas (`?passo=2` e `?passo=3`), todas
  opcionais. A tela conta as seis juntas ("4 de 6"). `/producer/events/[id]` é a página do evento, e
  `?editar=<parte>` abre a edição (`nome`, `data`, `capacidade`, `titulares` (SPEC-019), `local`, `capa` ou `descricao`). Cada
  pergunta e cada edição é uma entrada no histórico: o voltar do navegador e do celular volta uma
  pergunta sem perder o que foi preenchido, ou fecha a edição. Uma pergunta ainda não liberada volta à
  primeira pendente; depois do rascunho, qualquer uma abre direto, também ao recarregar. Endereço antigo
  com passo que não existe mais abre a última pergunta.
- **Cabeçalho da criação:** voltar, "Novo evento", o progresso em seis partes (as já feitas levam de volta
  a elas) e "Sair"; com o rascunho salvo, "Salvando" e "Rascunho salvo", e "Terminar depois", que leva a
  Eventos na aba Rascunhos. No celular, voltar, o progresso e "N de 6"; o aviso do rascunho é um toast,
  uma vez: "Rascunho salvo. O resto pode ficar para depois.".
- **A prévia (C2):** nome, categoria, data, lugar, capa e o menor preço, com um osso no que falta. O que
  nasce aparece no lugar do osso em `duration/entrada`; o nome acompanha a digitação, sem animar. É
  decorativa para o leitor de tela: o que ela mostra está nos campos.
- **1 Nome:** "Como se chama o evento?", o nome em Heading/H2 sobre uma linha e "O que é?", com as nove
  categorias. Enter continua.
- **2 Quando (C3):** "Quando vai ser?". "Começa" e "Termina" (opcional) dividem o calendário e a faixa de
  horários. Dia passado não se escolhe; no término, nem os antes do início. Escolhida só a hora do
  término, o dia é o do início, ou o seguinte quando a hora é igual ou anterior à do início; um dia de término tocado
  vale como foi tocado. O "x" tira o término. Embaixo, "Horário de Brasília", quanto falta e a duração de
  menos de um dia. O calendário abre no mês do início.
- **3 Onde:** "Onde vai ser?", com local, cidade, endereço e "Quantas pessoas cabem", a única obrigatória,
  digitada ou ajustada com menos e mais (de 10 em 10; de 50 em 50 a partir de 100; de 100 em 100 a partir
  de 1.000). "Criar rascunho" chama `POST /api/events` com tudo o que as três perguntas têm, com início e
  término em data e hora de Brasília enviados em ISO 8601 com o offset de `America/Sao_Paulo`. Criação e
  detalhes são um fluxo só na memória: voltar à criação mostra o que foi salvo, e a terceira pergunta passa
  a dizer "Continuar" e grava as mudanças (`PATCH`), sem criar outro rascunho. Recarregar na criação volta
  à primeira pergunta, vazia.
- **Cidade:** campo de busca com sugestões de `GET /api/cities?query=` (a partir de 2 letras, sem
  acento, 10 resultados, "Nome, UF"); guarda o código do IBGE e se troca, mas não se apaga (§8).
- **4 Capa (C4):** "Qual é a cara dele?". Escolhida ou solta a imagem, o navegador confere tipo e tamanho
  (JPG, PNG ou WebP até 5 MB), pede a URL (`POST .../cover/upload-url`), envia direto ao R2 com progresso e
  confirma (`PUT .../cover`) na hora. "Trocar capa" repete o fluxo. Erro de tipo, tamanho ou envio aparece
  no próprio campo, com "Escolher outra imagem"; a interface não remove a capa (E7). Uma imagem fora de
  16:9 avisa que as bordas ficam de fora. Durante o envio não se passa à pergunta seguinte.
- **5 Ingressos (C5):** "Quais ingressos você vende?", a barra "N de M lugares" com "Cabem mais N" e os
  tipos. Tocar num tipo, ou em "Criar o primeiro ingresso" e "Outro tipo de ingresso", abre a janela (folha
  no celular): a prévia do ingresso, nome, preço, quantidade e descrição opcional, gravados com `POST` ou
  `PATCH .../ticket-types`. O preço mostra o mínimo (`ticketMinPriceCents`); a quantidade oferece o que
  cabe (a lotação menos os outros tipos), também no rascunho. O tipo novo cai na lista e a barra cresce.
- **6 Sobre:** "O que o público precisa saber?", a descrição (até 5.000 caracteres) e a política de
  reembolso (até 2.000). "Concluir" abre a página do evento.
- **Detalhes:** "Continuar" grava só o que mudou (`PATCH /api/events/:id`).
- **Página do evento (C7):** a capa com o Status e "Trocar capa" (ou "Enviar capa"), o nome com a
  categoria, quando, onde, a lotação, os ingressos com a barra e os textos. O que falta para publicar é dito
  em `text/warning` na própria parte ("Falta a cidade"). O evento cancelado não se edita.
- **Editar uma parte (C8):** os campos da pergunta, em janela ou folha, com "Cancelar" e "Salvar".
  "Salvar" grava (`PATCH`) e fecha; "Cancelar", fechar e voltar descartam. A capa grava na hora, e o botão é
  "Concluir". No publicado, as regras da SPEC-004 §5 valem: início sempre no futuro, lotação não abaixo da
  soma dos tipos e quantidade não abaixo do vendido.
- **Publicação (C9, C10):** seis itens: a verificação, a capa, a categoria e a cidade, um tipo de ingresso,
  a data no futuro e os tipos dentro da lotação. O arco diz "N de 6"; abaixo, "Pronto para publicar", "Falta
  1 item", "Faltam N itens" ou, quando só falta esperar, "Quase lá", e a lista do que falta, com a ação que
  resolve. "Publicar evento" fica desabilitado enquanto faltar algo. No celular, a barra de baixo diz o
  primeiro item que se resolve ali e leva a ele; sem nenhum, "Publicar". Tocar no que ela diz abre a lista
  completa numa folha. "Publicar evento" abre "Publicar o evento?": "Ele entra no site e as vendas abrem na
  hora. Depois de publicado, o evento não volta a ser rascunho e os tipos de ingresso não podem mais ser
  apagados."
- **A cena (C11):** confirmar chama `POST /api/events/:id/publish`. A tela inteira mostra o cartaz e o arco
  correndo ("Publicando"), por no mínimo 400 ms. Publicado, o arco se fecha e aparecem "Seu evento está no
  ar", o link com "Copiar", "Ver página" e "Ir para o evento". Se a publicação falha, a cena se desfaz e a
  página diz o que houve. Com menos movimento pedido, a cena só troca o texto.
- **Requisito da verificação (E6),** pelo produtor (`GET /api/producers/me`), na ordem da tabela:

| Estado                                                        | Linha                             | Detalhe                                           | Ação                                 |
| ------------------------------------------------------------- | --------------------------------- | ------------------------------------------------- | ------------------------------------ |
| `onboardingStatus` `ready`                                    | Verificação aprovada              | —                                                 | —                                    |
| `stellar.status` `failed`                                     | Conta de recebimento com erro     | Prepare a conta de novo no Recebimento.           | "Resolver" → `/producer/receiving`   |
| `compliance.status` `compliance_request`                      | Pedido de informações da BlindPay | Responda para a verificação seguir.               | "Responder" → `/producer/receiving`  |
| `compliance.status` `rejected`                                | Verificação recusada              | Corrija os dados e envie de novo.                 | "Corrigir" → `/producer/receiving`   |
| `compliance.status` `verifying`                               | Verificação em análise            | Publicar fica liberado quando a BlindPay aprovar. | —                                    |
| verificação aprovada, conta a caminho ou carteira registrando | Liberando o recebimento           | Publicar fica liberado em instantes.              | —                                    |
| sem envio (`compliance.status` nulo)                          | Verificação pendente              | Termine a configuração do recebimento.            | "Configurar" → `/producer/receiving` |

- **Os outros itens, quando faltam:** "Capa do evento" ("Enviar"), "Categoria e cidade", "Categoria do
  evento" ou "Cidade do evento" ("Escolher"), "Um tipo de ingresso" ("Criar"), "Uma data no futuro"
  ("Trocar") e "Os tipos passam da lotação" ("Rever").
- **Publicado:** status "Publicado" e a mesma página, editável. O arco passa a contar o que foi vendido,
  com a receita (`soldTickets` e `salesCents` de `GET /api/events`), o link `<origem do app>/e/<slug>` com
  "Copiar" ("Copiado") e "Ver página"; no celular, os dois ficam na barra de baixo.
- **Validação, ao sair do campo e no "Continuar":** nome ("Escreva o nome do evento.") e categoria
  ("Escolha uma categoria.") obrigatórios; dia e hora de início obrigatórios ("Escolha o
  dia." e "Escolha a hora em que começa."), horário digitado com máscara, e no futuro ("Já passou. Use
  uma data futura."); término opcional, com dia e hora ("Escolha a hora em que termina.") e depois do
  início ("O término precisa ser depois do início."); lotação inteira a partir de 1 ("Informe quantas
  pessoas o evento comporta."), e nunca abaixo da soma dos tipos ("Os tipos já somam N
  lugares. Use N ou mais."); tipo com nome ("Escreva o nome do tipo."), preço a partir do mínimo ("O
  mínimo é R$ 60.", com o valor da API) e quantidade de 1 até o que cabe ("Passa da lotação: use até
  N.").
- **Erros da API → tela:** `422 ticket_price_below_minimum` (com `minimumCents`),
  `422 ticket_quantity_exceeds_capacity`, `422 event_starts_in_past`, `422 event_ends_before_start`,
  `409 ticket_quantity_below_committed` ("Não pode ficar abaixo do que já foi vendido ou
  reservado.") e `400 invalid_event` / `invalid_ticket_type` viram o erro do campo;
  `422 invalid_cover` vira Erro no arquivo da capa; `422 event_not_publishable` e
  `422 event_without_ticket_types` releem o evento e mostram o que falta; `409 producer_not_ready`
  relê o produtor e volta ao Publicar bloqueado; falha de rede, `5xx` e
  `503 cover_storage_unavailable`, toast de erro com "Tentar de novo".
- **Página pública do evento (SPEC-016 S21, E7):** o cartaz de `/e/[slug]` mostra a capa (`coverUrl`,
  cortada no centro): no desktop, o cartaz de 740 × 440 (`387:4114`); no celular, um cartão 16:9
  com `radius/xl` abaixo da barra superior (`600:3351`). Sem capa, a arte da marca, como hoje.
- **Limitação conhecida:** os `POST` de evento e de tipo de ingresso não têm chave de idempotência;
  repetir um envio que ficou sem resposta pode criar um rascunho ou um tipo em dobro, que a interface
  não apaga (P6).

## 7. Regras (critérios de aceite)

| Etapa       | Regra                                                                                                | Origem             |
| ----------- | ---------------------------------------------------------------------------------------------------- | ------------------ |
| Acesso      | O sistema só abre com sessão e perfil de produtor; quem só compra fica no site público               | D-29, N5           |
| Navegação   | Só os itens que existem; a conta e "Sair" sempre ao alcance                                          | N1–N3              |
| Painel      | Últimas vendas e o aviso de venda nova não mostram nada de quem comprou                              | RN-010, N6         |
| Perfil      | Um perfil de produtor por conta; o nome aparece como "Organizado por" na página do evento            | SPEC-003, D-20     |
| Conta       | A conta de recebimento é preparada ao criar o perfil, sem depender da verificação; o produtor assina | D-23, D-28         |
| Verificação | Dados e documentos vão direto para a BlindPay; o Access não guarda cópia                             | SPEC-003 §13       |
| Verificação | Recusa cria uma tentativa nova; não se edita cadastro recusado                                       | SPEC-003, BlindPay |
| Arquivos    | Só documentos brasileiros; selfie em JPG ou PNG; até 3 MB, com as fotos reduzidas no navegador       | R5, R8, SPEC-003   |
| Conta       | Uma ativação de conta por vez no navegador; a seguinte espera a anterior ser confirmada na rede      | R7                 |
| RFI         | Texto da compliance sem alteração; resposta única; prazo de 27 dias                                  | BlindPay           |
| Rascunho    | Pode ser criado antes da verificação aprovada                                                        | SPEC-004           |
| Capa        | Só JPG, PNG ou WebP até 5 MB, conferidos no R2 antes de valer; a chave é do próprio evento           | D-30, E1           |
| Cidade      | Sempre um município da base do IBGE; o endereço não decide a cidade                                  | D-30, E3           |
| Publicação  | Exige produtor `ready`, capa, categoria, cidade, um tipo, data no futuro e tipos na capacidade       | SPEC-004, E1–E3    |
| Preço       | Mínimo `TICKET_MIN_PRICE_CENTS`; a taxa de serviço é paga por quem compra                            | D-26, SPEC-005     |
| Publicado   | Não volta a rascunho; tipos não podem ser apagados; por isso publicar pede confirmação               | SPEC-004, C10      |

## 8. Ajustes de backend (15A)

- **`GET /api/producers/onboarding/customer`:** lê na BlindPay (`GET /customers/{id}`) a tentativa
  atual e devolve `{ status, reasons: [{ code, message }], draft }`. `status` é o `kyc_status` da
  BlindPay; `reasons` são os `kyc_warnings` não resolvidos (código da AiPrise e mensagem em inglês;
  o web mostra a frase em português e a mensagem como veio, R4), e os `fraud_warnings` ficam fora (P3); `draft`, os
  dados sem arquivo para preencher a nova tentativa (nome, sobrenome, nascimento `YYYY-MM-DD`, CPF,
  telefone, endereço com o país, e o país e o tipo do documento). Nada é gravado nem logado. Sem
  tentativa, `404 blindpay_customer_not_found`; falha da BlindPay, `503
compliance_provider_unavailable` ou `422 customer_fetch_failed`, como no resto do onboarding.
- **SPEC-004, visão privada do evento:** ganha `ticketMinPriceCents` (o valor de
  `TICKET_MIN_PRICE_CENTS`).
- **SPEC-004, `GET /api/events`:** cada evento ganha `soldTickets` (ingressos de compras com
  pagamento confirmado ou emitidas) e `salesCents` (soma dos subtotais dessas compras, sem a taxa
  de serviço), lidos sob a política `purchases_producer_read`.
- **`GET /api/producers/me/sales?period=7d|30d|90d`:** `{ period, tickets, salesCents, previous:
{ tickets, salesCents }, daily: [{ date, tickets, salesCents }] }`, com as mesmas compras do item
  anterior, contadas pela data da confirmação no fuso `America/Sao_Paulo`. `period` é obrigatório;
  `7d` é hoje e os 6 dias anteriores, e `previous` é o período anterior de mesma duração; `daily`
  traz todos os dias do período, do mais antigo ao de hoje, com zero onde não houve venda.
- **`GET /api/producers/me/sales/recent?limit=5`:** as últimas compras confirmadas: `{ eventName,
ticketTypeName, quantity, subtotalCents, confirmedAt }`, `limit` de 1 a 20 (padrão 5). Nenhum dado
  de quem comprou. Consulta fora disso, nas duas rotas: `400 invalid_sales_query`.
- **Cidades:** tabela `cities` (`ibge_code` inteiro, chave; `name`; `uf` de 2 letras), carregada por
  migration a partir da lista de municípios do IBGE (API de Localidades), versionada no repositório.
  `GET /api/cities?query=` (autenticada): busca sem acento pelo início do nome ou de qualquer palavra
  dele, até 10, ordem alfabética; menos de 2 letras, `400 invalid_city_query`.
- **SPEC-004, evento:** ganha `category` (enum `EventCategory`; na API, em minúsculas como os
  estados: `shows`, `parties`, `theater`, `standup`, `sports`, `festivals`, `kids`, `courses`,
  `food`), `cityCode` (FK para `cities`) e `coverKey` (chave no R2), todos opcionais no rascunho.
  Categoria e cidade se trocam, mas não se apagam; código fora da base, `400 invalid_event` com
  `fields: ["cityCode"]`. As visões privada e pública ganham `category`, `city: { code, name, uf }` e
  `coverUrl` (`R2_PUBLIC_BASE_URL` + chave). Publicar sem algum deles → `422 event_not_publishable`
  com `missing` (`cover`, `category`, `city`).
- **Capa:** `POST /api/events/:id/cover/upload-url` com `{ contentType }` (`image/jpeg`,
  `image/png` ou `image/webp`) → `{ uploadUrl, key, expiresAt }`: PUT assinado no R2 por 10 min, com
  `Content-Type` assinado; a chave é `events/<eventId>/<uuid>.<ext>`. `PUT /api/events/:id/cover`
  com `{ key }` confere a chave do evento e o objeto no R2 (`HEAD`: o tipo assinado, até 5 MB) e
  grava `coverKey`; fora disso, `422 invalid_cover`. Só objeto do próprio evento é apagado (tipo ou
  tamanho errado): chave de outro evento é recusada sem tocar no objeto dele. `DELETE
/api/events/:id/cover` limpa a capa do rascunho; no evento publicado, `409 event_cover_required`.
  Trocar ou remover apaga o objeto anterior depois de gravar. Envio abandonado, ou objeto que o R2
  não apagou, fica sem dono no bucket; é aceito. Sem o R2 configurado (só fora de production), as
  três rotas respondem `503 cover_storage_unavailable` e `coverUrl` vem `null`.
- **SPEC-008, `GET /api/me/tickets` e `/:id`:** o evento ganha `coverUrl`, para os cartões de Meus
  ingressos (9D).

### Cadastro de brasileiro (15E)

- **`POST /api/producers/onboarding/customer`**, `type: "individual"`: passam a ser obrigatórios
  `idDocNumber` (até 64 caracteres), `nationality` (só `"BR"`), `occupation`,
  `estimatedAnnualRevenue`, `expectedMonthlyVolume`, `accountPurpose` (só
  `"receive_payments_for_goods_and_services"`), `sourceOfFundsDocType`, `sourceOfWealth`,
  `proofOfAddressDocType` e `proofOfAddressDocFile`. Cada lista aceita só os valores da tabela do §6;
  o resto recebe `400 invalid_onboarding_input`. Nada disso é gravado nem logado, como os demais dados.
- **`GET /api/producers/onboarding/customer`:** o `draft` ganha os mesmos campos, menos o arquivo,
  a nacionalidade e a finalidade, para a nova tentativa (R2). Valor fora das listas volta como `null`.
- **`type: "business"`** segue como está e sem tela: também perdeu a validade com as novas
  exigências, e é refeito na SPEC do cadastro de empresa.

## 9. Configuração

Variáveis novas, com entrada no `.env.example`: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
`R2_SECRET_ACCESS_KEY`, `R2_BUCKET` e `R2_PUBLIC_BASE_URL`, as cinco juntas ou nenhuma, obrigatórias
em production. Vazias em development, não há capa e, portanto, nenhum evento publica: testar a
publicação fora do ponta a ponta pede o bucket de desenvolvimento (§11).
`BLINDPAY_ALLOWED_REDIRECT_ORIGINS` precisa incluir a origem do web em cada ambiente (já existe). Os
tokens novos (P8) entram no snapshot `packages/ui/tokens/figma-tokens.json` na 15B.

## 10. Testes

- **Backend (15A):** unitários do mapeamento de avisos e do `draft` (sem arquivos) e da chave da
  capa; integração do endpoint da tentativa (recusada, aprovada, sem tentativa, falha da BlindPay),
  do `ticketMinPriceCents`, dos vendidos e vendas por evento e do resumo e das vendas recentes
  (compras confirmadas, emitidas, pendentes, falhas e de outro produtor; período anterior; fuso;
  nenhum dado de comprador na resposta); cidades (busca sem acento, limite); capa (URL assinada,
  confirmação válida, tipo e tamanho inválidos, chave de outro evento, troca e remoção, com o R2
  simulado); publicação sem capa, categoria ou cidade.
- **Unitários (web):** item ativo da navegação; para onde o layout leva sem sessão e sem perfil;
  estado do Painel a partir do produtor; tendência; o convite antes da primeira venda, os outros
  eventos e a venda que chega (15F); etapa atual do Recebimento e a rota de cada
  etapa e de cada passo; CPF, máscaras, nascimento → ISO e telefone +55; CEP → endereço (achado,
  não achado e falha); regras e redução de arquivos; campos e estado do RFI e a divisão em
  perguntas; fila de ativação (R7); data e hora de Brasília → ISO; preço em reais ↔ centavos;
  validação da capa no navegador; o que cabe na capacidade; requisitos de publicação, a linha da
  verificação por estado (E6) e o motivo; o resumo de cada seção; erros da API → tela e estado do
  campo (§6).
- **Ponta a ponta (Playwright, API simulada):** navegação pela barra lateral (aberta e recolhida) e
  pelas abas; menu e folha da conta com "Sair" e com a ida ao site; sem perfil → criar
  perfil → conta de recebimento (assinatura simulada e erro); com perfil, `/producer/start` → Painel;
  termos com `tos_id` e sem aceite; dados passo a passo com o CEP preenchendo o endereço (e o CEP
  não encontrado) e o voltar sem perder o preenchido, pelo navegador e pelo progresso; documentos um
  por tela (com erro de arquivo); corrigir a partir da conferência e voltar a ela; a cena do envio;
  nenhum formulário rola em 360 × 780 e 1440 × 900; envio em processamento,
  recusado e com falha; em análise, pendência com resposta e prazo encerrado, recusado com nova
  tentativa preenchida e sem motivo, conta a caminho, liberando (e a falha), pronto e conta com erro;
  as mesmas rotas no desktop e no celular; Painel em todos os estados; Eventos; criar o rascunho em
  3 passos (com o início no passado) e os detalhes em 4 (cidade, capa com envio, erro e troca, tipo
  abaixo do mínimo e acima da capacidade); voltar dos detalhes à criação sem outro rascunho; editar
  uma seção; publicar bloqueado por estado da verificação; publicar, com a confirmação no celular, e
  o link do publicado; a página pública do evento com a capa e sem ela.
- **Ponta a ponta da 15F:** trocar o número e o período; a venda que chega pela releitura (total, barra
  de hoje, arco e lista) e a que falha sem tirar nada da tela; nada é relido com a aba escondida; cada
  estado antes da primeira venda; com menos movimento pedido, os números só mudam.
- **Unitários da 15H:** as perguntas feitas em sequência e a rota de cada uma; o que falta em cada
  resposta; para onde "Continuar" leva durante uma correção; o CPF mascarado e as linhas da ficha; o
  progresso do envio de arquivo.
- **Unitários da 15G:** o dia do término a partir da hora; os dias do calendário que se escolhem; a duração
  e quanto falta; o passo do ajuste da lotação; o rótulo do botão de cada pergunta; o que a prévia mostra;
  os itens da publicação, o título e o primeiro que se resolve; a proporção da capa.
- **Ponta a ponta da 15G:** as seis perguntas, com os erros de cada uma; o que se digita logo que a pergunta
  aparece não se perde; voltar sem criar outro rascunho; "Deixar para depois" e "Terminar depois"; o
  calendário pelo teclado; a capa escolhida, solta, recusada e trocada; os tipos e a barra; editar cada
  parte, com salvar, cancelar e o voltar do navegador; publicar bloqueado, confirmado e com falha; a cena
  com e sem menos movimento; a lista; nenhuma pergunta rola em 360 × 780 e 1440 × 900.
- **Conferência visual:** cada tela do §5 em 360 e 1440 (e o Painel no modo claro), registrada no PR.

## 11. Validação real

No staging (SPEC-013, 13C), na Testnet, com a instância de testes da BlindPay e o bucket R2 do
staging, pelo produto: uma conta nova
cria o perfil, prepara a conta de recebimento (assinatura no navegador) e passa pela verificação
(Development aprova sozinho; nome `Fail` força a recusa); cria um evento com capa, categoria e cidade
e o publica; outra conta compra pelo checkout da SPEC-014, paga o Pix de teste e recebe o ingresso,
que aparece em Meus ingressos e nas vendas recentes do Painel. Fecha o smoke 3C da SPEC-003 e o ponta
a ponta da SPEC-005.

## 12. Fora do escopo

- o site público: Início, Explorar, Para produtores, Conta e a moldura (SPEC-016);
- empresa (KYB), que ganha SPEC própria (P1), e o acompanhamento do limite mensal nas vendas (R15);
- cancelar e apagar evento, apagar tipo de ingresso (P6);
- detalhe de taxas (D-27), gráficos e comparações além do Painel (SPEC-012); saldo e saque são da SPEC-011;
- a entrada no evento (SPEC-009, item Entrada da navegação);
- e-mails de aviso ao produtor; recorte ou tratamento da capa no servidor; edição do nome público;
  troca manual de tema;
- novo aceite quando a BlindPay atualiza os termos: a cotação do Pix passa a ser recusada para o
  produtor que não aceitou a versão nova, e o Access ainda não tem como pedir o aceite (SPEC-003 §18).
  Dívida registrada em 14/10/2026, a resolver antes da abertura ao mercado.

## 13. Definição de pronto

- [x] 15H: Recebimento, a tela principal e os formulários, com testes e conferência visual em 360/1440,
      claro e escuro (26/12/2026).
- [x] 15G: criar evento em seis perguntas, a página do evento e a publicação, com testes e conferência
      visual em 360/1440, claro e escuro (26/12/2026).
- [x] 15F: Painel ao vivo, com testes e conferência visual em 360/1440, claro e escuro (26/12/2026).
- [ ] 15E: dados exigidos de brasileiros, com testes, conferência visual em 360/1440 e um cadastro
      aprovado pela BlindPay Development no staging.
- [ ] Telas do §5 e componentes do §5.3 revisados pelo Matheus.
- [x] 15A: endpoints e campos do §8, com testes (PR #29, 08/10/2026).
- [x] 15B: esqueleto e Painel com conferência visual em 360/1440 e modo claro (PR #31, 09/10/2026).
- [x] SPEC-016 16A (moldura do site) e SPEC-014 9D (Meus ingressos) no ar, logo depois da 15B
      (PR #33, 11/10/2026, e PR #34, 12/10/2026).
- [x] 15C: Criar perfil e Recebimento com conferência visual (PRs #39, #40 e #41, de 30/10 a
      01/11/2026).
- [x] 15D: Evento e a capa na página pública com conferência visual (PRs #42 e #43, 22/12/2026).
- [x] Build, lint, typecheck, unitários, integração e ponta a ponta passam.
- [ ] Validação real executada (§11).
