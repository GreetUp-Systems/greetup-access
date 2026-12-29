# SPEC-016 — App web · Site público

> **Status:** aprovada em 07/10/2026; 16A implementada em 11/10/2026 (PR #33), 16B e 16C em 24/12/2026 (PRs #55 e #57); 16D em 28/12/2026
>
> **Versão:** 1.6 (16D: Para produtores no desenho e nos textos aprovados em 29/12/2026, S36 a S41); 1.5 (endereço que não existe, S35); 1.4 (a Conta vira uma lista curta, S34); 1.3 (16C: o desenho aprovado do Início e do Explorar, S26 a S33); 1.2 (16B: as coordenadas das cidades, S23 a S25); 1.1 (recorte da 16A, rodapé, sessão e Conta, revistos em 09/10/2026)
>
> **Atualizada em:** 26/12/2026
>
> **Depende de:** SPEC-004 (eventos e leitura pública), SPEC-005 (disponibilidade e compras),
> SPEC-008 (ingressos do comprador), SPEC-014 (base do web, página do evento, checkout, 9D; a 16A
> vem antes do 9D, que entra na moldura dela), SPEC-015 15A (capa, categoria e cidade do evento) e 15B (Barra de abas e tokens) e a
> [arquitetura de informação](../design/information-architecture.md).

## 1. Objetivo

Dar ao web a camada aberta a todos (D-29):

1. a moldura do site: cabeçalho por sessão, menu da conta, rodapé, Barra de abas no celular e a
   Conta;
2. o Início, com a vitrine: destaques, categorias, eventos da cidade com filtros, cidades e
   recém-anunciados;
3. o Explorar, com busca e filtros que mostram quantos eventos cada opção traz, o seletor de cidade
   e o estado sem resultado com sugestões;
4. a página Para produtores;
5. a página do evento com o cabeçalho do site e a área do comprador, onde a SPEC-014 9D põe Meus
   ingressos.

Quem compra acha o evento sem depender do link do produtor; quem produz chega ao sistema do produtor
(SPEC-015) por "Começar a vender".

## 2. Fontes

- **Estrutura:** [`docs/design/information-architecture.md`](../design/information-architecture.md).
- **Telas:** página "Site público" do
  [Design System](https://www.figma.com/design/WYqT9b0lxW4QhWmjuoPblV) (§5). Releia cada nó antes de
  implementar a tela.
- **Componentes:** páginas "Vitrine", "Filtros", "Site" e "Folha" do Design System;
  [`docs/design/component-map.md`](../design/component-map.md).
- **Referências:** Sympla, Eventbrite, Shotgun e Dice (vitrine, filtros e cidade); páginas de produto
  no padrão de SaaS para Para produtores. Trazidas pelo Matheus em 06/10/2026.
- **Textos de Para produtores:** os da §6, aprovados em 29/12/2026, que substituem os de 06/10/2026, conferidos com D-09, D-12, D-26, D-27,
  SPEC-003 (P1 da SPEC-015), SPEC-008 e a documentação da BlindPay.

## 3. Decisões desta SPEC (06/10/2026)

| #   | Decisão                                                                                                                                                                                                                                                                           |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | Duas camadas (D-29). O site é aberto; Meus ingressos e Conta exigem sessão.                                                                                                                                                                                                       |
| S2  | Cabeçalho por sessão. Visitante: Para produtores e Entrar. Quem compra: Para produtores, Meus ingressos e o avatar. Quem também produz: Meus ingressos, Painel do produtor e o avatar. Menu da conta: Meus ingressos, Conta, Vender ingressos (ou Painel do produtor) e Sair.     |
| S3  | Quem compra aparece pelo e-mail e pela inicial dele: o Access não guarda nome de comprador. Quem também produz aparece pelo nome público e as iniciais.                                                                                                                           |
| S4  | Celular: Barra de abas Início · Ingressos · Conta. Sem abas: a página do evento, checkout, seletor de cidade, folha de filtros, o ingresso aberto e Para produtores, que tem a barra fixa "Começar a vender".                                                                     |
| S5  | Só o que existe: a busca entra no cabeçalho junto com o Explorar (16C) e "Para produtores" junto com a página (16D). Até lá, o cabeçalho é o da S2 sem a busca e sem "Para produtores".                                                                                           |
| S6  | Cidade: "Todo o Brasil" por padrão; a escolha vale para o site inteiro, fica no navegador (S31) e vai na URL do Explorar. A lista só tem cidades com evento à venda, com a contagem. "Usar minha localização" depende de uma base de coordenadas com licença conferida (§13, Q1). |
| S7  | Filtros com contagem combinada: cada faceta conta com os outros filtros aplicados e sem o dela. Categoria sem resultado some; faixa de preço sem resultado fica desabilitada. Sem resultado, até duas sugestões que tiram um filtro, com a contagem.                              |
| S8  | Busca por texto no nome do evento, no local, na cidade e no nome do produtor, sem acento e sem diferenciar maiúsculas (`unaccent` + `ILIKE`), sem motor de busca externo.                                                                                                         |
| S9  | A vitrine mostra eventos publicados com `startsAt` no futuro (a compra fecha no início, SPEC-014). Esgotado aparece com o selo; cancelado e rascunho não aparecem.                                                                                                                |
| S10 | Início: Destaques (até 5) são os eventos com capa mais vendidos nos últimos 7 dias, na cidade escolhida; sem vendas, os próximos com capa. Seção sem conteúdo não aparece.                                                                                                        |
| S11 | Para produtores usa os textos aprovados; as imagens do produto são capturas das telas do Figma, guardadas como arquivos estáticos e refeitas quando as telas mudam; o valor mínimo vem de `TICKET_MIN_PRICE_CENTS`. A página só vai ao ar com o saque pronto (§13, Q2).           |
| S12 | A página do evento usa o cabeçalho do site no desktop; o checkout segue com o cabeçalho focado; no celular, só a ação da conta muda (S19) (§13, Q3).                                                                                                                              |
| S13 | Início, Explorar, Para produtores e a página do evento renderizam no servidor (Next.js), com título, descrição e imagem de compartilhamento (a capa, no evento) por página.                                                                                                       |
| S14 | Tokens `space/20` (80) e `space/24` (96), para o espaço entre seções do site, já no snapshot desde a 15B; ícones Lucide novos `locate-fixed` e `arrow-up-down` (16C).                                                                                                             |

### Decisões da 16A (09/10/2026)

| #   | Decisão                                                                                                                                                                                                                                                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| S15 | Tema: o site é sempre escuro. Fechada em 24/12/2026, com o desenho do Início: o cartaz de cada evento é a luz da página, e o quadro claro do Figma saiu de uso.                                                                                                                                                                                        |
| S16 | Rodapé só com os caminhos que existem ou chegam antes da validação: "Meus ingressos", "Vender ingressos" e "Painel do produtor". "Explorar eventos" entra na 16C; a coluna Access, quando houver Termos de uso e Política de privacidade. Aparece no desktop da área do comprador; a página do evento e o celular ficam sem rodapé até o Início (16C). |
| S17 | Sem sessão, Meus ingressos e Conta abrem a identificação da SPEC-014 com `origin: "login"` dentro da moldura; depois do código, a pessoa fica na rota pedida, e fechar leva ao Início. O "Entrar" do cabeçalho deixa a pessoa na página em que estava.                                                                                                 |
| S18 | Se `GET /api/producers/me` falha (rede ou 5xx), o cabeçalho, o menu e a Conta tratam a pessoa como quem só compra, sem estado novo.                                                                                                                                                                                                                    |
| S19 | Na página do evento, no celular, a ação da Barra superior é "Conta" (ícone user) e leva a `/me`; sem sessão, é "Entrar".                                                                                                                                                                                                                               |
| S20 | O checkout fica com o cabeçalho focado da SPEC-014: o logo e a conta no desktop; no celular, a barra de cada passo.                                                                                                                                                                                                                                    |
| S21 | A 16A troca só o cabeçalho da página do evento e põe a capa como imagem de compartilhamento (S13). A capa no cartaz entra na SPEC-015 15D, com o envio da capa.                                                                                                                                                                                        |
| S22 | `/` só ganha página com o Início (16C). Até lá, o logo, a aba Início e o "Sair" já apontam para ele, sem página provisória.                                                                                                                                                                                                                            |

### Decisões da 16B (24/12/2026)

| #   | Decisão                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S23 | **Coordenadas das cidades (Q1):** o ponto da sede de cada município, das Localidades do Brasil 2022 do IBGE, a mesma origem da lista de cidades. O termo de dados abertos do governo federal (Resolução CGINDA nº 2/2017) libera o uso, inclusive comercial, com a fonte citada, e ela fica na migration; não há licença própria do arquivo. O centro do território não serve: quem está no centro de São Paulo cairia em São Caetano do Sul. |
| S24 | **Localização com duas casas decimais** (cerca de 1 km): basta para a cidade mais próxima, e a API recusa mais do que isso, para o ponto exato da pessoa nunca chegar ao servidor.                                                                                                                                                                                                                                                            |
| S25 | **Preço e esgotado:** o preço do cartão é o menor entre os tipos ainda à venda; esgotado não tem preço e não entra em nenhuma faixa. R$ 100 fica em "Até R$ 100", e R$ 200, em "R$ 100 a R$ 200".                                                                                                                                                                                                                                             |

### Decisões da 16C (24/12/2026)

Do protótipo "Site do Access", aprovado pelo Matheus em 24/12/2026. Vidro e movimento são os da
SPEC-018 e da SPEC-014 9E.

| #   | Decisão                                                                                                                                                                                                                                                                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S26 | **A data sai do cartaz.** O selo cobria o nome do evento na arte do produtor. No cartão, a data vira um bloco ao lado do título (dia da semana, dia e mês); na linha do celular, continua acima do título. Nada fica por cima do cartaz: esgotado aparece no texto, com o cartaz apagado.                                                                                                                           |
| S27 | **Uma lista só.** O Início e o Explorar têm a mesma cabeça: "Eventos em [cidade]" com a contagem, as categorias com quantos eventos cada uma traz, as datas, a ordem e os filtros. Tudo filtra ali mesmo, sem trocar de página, inclusive a categoria no Início. O Início mostra 8 eventos e leva ao Explorar com os mesmos filtros.                                                                                |
| S28 | **Filtros:** Quando, Categoria e Preço numa folha de vidro no celular e numa janela de vidro no desktop, com a contagem em cada opção. "Qualquer data" e "Qualquer preço" ficam sem contagem, que a API não calcula sem o próprio filtro. "Escolher datas" (de, até) fica só ali; com um intervalo aplicado, ele aparece na fileira de datas.                                                                       |
| S29 | **Destaques são um baralho de cartazes:** o da vez na frente e os próximos aparecendo atrás. Arrasta com o dedo ou o mouse, com mola; setas, pontos e teclado também trocam. A luz da página é o cartaz desfocado, que se mistura ao do próximo. O texto sobe a cada troca. Não troca sozinho.                                                                                                                      |
| S30 | **Abrir um evento é imediato:** o cartaz tocado cresce até o topo da página do evento, com o nome, a data e o local que o cartão já sabia, e o resto chega em seguida. Ao voltar, a lista está como estava (filtros, eventos carregados e rolagem) e o cartaz volta para o lugar. No celular, a página aberta a partir da lista troca o logo por "Voltar"; quem chega por link compartilhado vê a página de sempre. |
| S31 | **A cidade fica num cookie do navegador** (`access_city`, um ano), e não no `localStorage`: o servidor precisa dela para a página já chegar na cidade certa, sem trocar depois de aberta. Guarda só o código do IBGE, o nome e a UF. No Explorar vale a URL: sem `city`, é todo o Brasil, para o link mostrar a todos o mesmo resultado.                                                                            |
| S32 | **Faixa para produtores** antes da 16D: "Começar a vender" leva a `/producer/start`; "Como funciona" entra com a página (S5).                                                                                                                                                                                                                                                                                       |
| S33 | **Busca:** a pílula diz "Buscar evento, lugar ou cidade" (não há artistas no evento) e abre um painel de vidro, com eventos e cidades enquanto a pessoa digita. Está no cabeçalho do desktop em todo o site e no topo do Início e do Explorar no celular.                                                                                                                                                           |
| S34 | A Conta é uma lista curta, igual no celular e no desktop (`size/account-list`): quem entrou, com "Você entra com um código enviado para este e-mail."; Meus ingressos, com quantos há pela frente; Vender ingressos ou Painel do produtor; e Sair. Aprovada no protótipo de 26/12/2026; substitui as seções da 16A.                                                                                                 |
| S35 | **Endereço que não existe:** a página de erro é do site, em português, com o cabeçalho, os arcos da marca, "Esta página não existe", "O endereço pode ter mudado ou estar errado." e "Explorar eventos". Vale para qualquer endereço sem página, também um evento que não está mais no ar, e responde `404`. Antes, era a página padrão do Next, preta e em inglês.                                                 |
| S36 | **O desenho de Para produtores** é o do protótipo de 29/12/2026: abertura com o Painel que se levanta com a rolagem; a história de um ingresso em cinco momentos, num celular fixo; os eventos; segurança; custos, com uma simulação; perguntas; e a chamada final. Substitui os cartões e os passos numerados de outubro.                                                                                          |
| S37 | **Tom:** profissional, sobre o que decide a escolha de um produtor (recebimento, segurança, controle e custo). Só afirma o que o Access já faz; os limites aparecem com clareza: dólar digital, US$ 10 mil por mês e só pessoa física. Reembolso e cancelamento entram quando a regra existir.                                                                                                                      |
| S38 | **Imagens:** capturas do próprio app com dados de exemplo, em `apps/web/app/_assets/producers/`, com foto de licença livre (CC0). Refeitas quando as telas mudam.                                                                                                                                                                                                                                                   |
| S39 | A página tem o próprio cabeçalho: as seções, "Começar a vender" depois da abertura e a conta. Quem já é produtor vê "Ir para o Painel" no lugar de "Começar a vender".                                                                                                                                                                                                                                              |
| S40 | O preço mínimo e o saque mínimo vêm de `GET /api/public/selling-terms`, para a página não repetir número fixo; sem resposta, as duas frases saem. A mesma rota traz o limite mensal em reais, pela cotação da BlindPay lida no máximo uma vez por hora; sem ela, a simulação não avisa o limite, que segue nas perguntas.                                                                                           |
| S41 | **O movimento segue a rolagem** com CSS onde o navegador sabe; nos outros, e para quem pede menos movimento, tudo já está no lugar.                                                                                                                                                                                                                                                                                 |

## 4. Entregas

| Parte | Conteúdo                                                                                                                                                                                                                                                                                | Quando                          |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| 16A   | Moldura: layout público (cabeçalho por sessão, sem a busca e sem "Para produtores"), menu da conta, rodapé, abas do celular e a Conta; a página do evento com o cabeçalho do site e a capa como imagem de compartilhamento; o layout da área do comprador, onde o 9D põe Meus ingressos | depois da 15B, antes do 9D      |
| 16B   | Backend público: listagem com busca, filtros e facetas; cidades com eventos; dados do Início                                                                                                                                                                                            | depois da validação da SPEC-015 |
| 16C   | Início, Explorar (desktop e celular, folha de filtros, seletor de cidade, sem resultado) e a busca no cabeçalho                                                                                                                                                                         | depois da 16B                   |
| 16D   | Para produtores (desktop e celular) e "Para produtores" no cabeçalho                                                                                                                                                                                                                    | depois da 16C                   |

Cada parte é um PR próprio, com a conferência visual 360/1440 registrada.

## 5. Telas, rotas e componentes

### 5.1 Telas (página "Site público")

| Tela                                  | Rota                         | Celular     | Desktop     |
| ------------------------------------- | ---------------------------- | ----------- | ----------- |
| Início                                | `/`                          | `327:575`   | `325:31`    |
| Para produtores                       | `/producers`                 | `743:7229`  | `743:6889`  |
| Explorar (desktop com o popover Onde) | `/explore`                   | `358:2380`  | `355:1759`  |
| Explorar · Filtros                    | sobreposição                 | `360:2515`  | `635:6543`  |
| Busca aberta                          | sobreposição                 | `635:7558`  | `635:7103`  |
| Cabeçalho rolado                      | todo o site                  | —           | `635:7907`  |
| Explorar · Cidade                     | sobreposição                 | `360:16030` | `355:1759`  |
| Explorar · Sem resultados             | `/explore`                   | —           | `357:2217`  |
| Meus ingressos (9D)                   | `/me/tickets`                | `146:2582`  | `150:2853`  |
| Meus ingressos · Anteriores (9D)      | `/me/tickets?aba=anteriores` | `157:2067`  | `157:2232`  |
| Meus ingressos · Vazio (9D)           | `/me/tickets`                | `176:2209`  | `176:5667`  |
| Ingresso (9D)                         | `/me/tickets/[id]`           | `154:3551`  | `156:2434`  |
| Conta · quem compra                   | `/me`                        | `300:4512`  | `300:4244`  |
| Conta · quem também produz            | `/me`                        | `391:4135`  | `370:13566` |
| Página do evento (proposta, S12)      | `/e/[slug]`                  | —           | `387:4114`  |
| Endereço que não existe (S35)         | qualquer outro               | `686:6830`  | `686:6703`  |

Na 16A, o `387:4114` vale pelo cabeçalho; o cartaz com a capa é conferido na SPEC-015 15D (S21).

### 5.2 Componentes

| Figma (página)                                      | Código (shadcn/ui, adaptado)                                                                       |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Cabeçalho do site, Busca do site (Site)             | cabeçalho com a pílula da busca, que abre um `Dialog`, e o gatilho da cidade                       |
| Menu da conta, variantes Site (Barra lateral)       | `DropdownMenu`                                                                                     |
| Rodapé do site, Pergunta (Site)                     | rodapé; `Accordion`                                                                                |
| Cartão da vitrine (Vitrine)                         | `showcase-card.tsx`, composição                                                                    |
| Destaque da vitrine (Vitrine)                       | `poster-deck.tsx`: o carrossel do shadcn (embla) não empilha os cartazes nem segue o dedo com mola |
| Datas (Vitrine)                                     | `ToggleGroup`                                                                                      |
| Chip de filtro, Categoria (Vitrine)                 | `ToggleGroup`; `category.tsx`                                                                      |
| Opção, Filtro de cidade (Filtros)                   | `option.tsx` dentro de `Popover` no desktop e `Drawer` no celular                                  |
| Cabeçalho da folha, Barra de ações (Folha)          | `Drawer` (vaul) com cabeçalho e rodapé                                                             |
| Barra de abas (Barra de abas)                       | `tab-bar.tsx` (SPEC-015 15B), com Início · Ingressos · Conta                                       |
| Cartão de evento, "Mostrar capa" (Cartão de evento) | o da 9D, com a capa do evento; desde a 9F, o Ingresso com canhoto e a Fita de ingresso             |

## 6. Comportamento

### Moldura (16A)

- **Sessão:** o cabeçalho lê a sessão Privy e `GET /api/producers/me` para saber se a pessoa também
  produz; `404 producer_not_found` é quem só compra, e uma falha conta igual (S18). Enquanto carrega,
  o espaço da conta fica reservado (o estado de sessão carregando da SPEC-014). Sem sessão, a área
  do comprador abre a identificação dentro da moldura (S17).
- **Menu da conta:** Meus ingressos → `/me/tickets`; Conta → `/me`; Vender ingressos →
  `/producers` (até a 16D, `/producer/start`); Painel do produtor → `/producer`; Sair encerra a
  sessão Privy e volta ao Início. Os links já apontam para o destino final, sem página provisória:
  `/me/tickets` passa a existir no 9D, e `/producer/start`, na 15C.
- **Conta (S34):** as iniciais e o e-mail de quem entrou; "Meus ingressos", com a contagem dos que são de
  eventos pela frente (sem ela, enquanto carrega ou se a leitura falha); para quem produz, "Painel do
  produtor" com o nome público; para quem só compra, "Vender ingressos", que leva a `/producer/start`; e
  "Sair". Os textos são os do Figma, os mesmos nas duas larguras.
- **Rodapé:** os links e as telas da S16: Meus ingressos → `/me/tickets`; Vender ingressos →
  `/producer/start` (só o do menu muda na 16D); Painel do produtor → `/producer`.
- **Página do evento:** o cabeçalho do site no desktop (S12) e a capa como imagem de
  compartilhamento (S13, S21); no celular, a Barra superior com a
  ação da conta (S19) e sem abas. O checkout fica com o cabeçalho focado (S20).
- **Tema:** escuro até a 16C (S15).
- **Meus ingressos e ingresso:** as telas da 9D, que o 9D põe no layout da área do comprador; os
  cartões usam `coverUrl` do evento e, sem capa, a arte da marca.

### Lista de eventos (16C, no Início e no Explorar)

- **Título:** "Eventos em [cidade]", com a cidade como seletor, e "N eventos à venda", que conta até o
  número novo quando muda.
- **Categorias:** as que têm evento com os outros filtros aplicados, com a contagem; tocar de novo
  tira o filtro. A escolhida continua visível mesmo sem resultado.
- **Datas:** Qualquer data, Hoje, Amanhã, Este fim de semana, Esta semana e Este mês, numa fileira em
  que a pílula creme desliza até a escolhida. Data sem evento fica desabilitada.
- **Ordem:** um botão que alterna Data (padrão) e Mais vendidos (ingressos dos últimos 7 dias).
- **Filtros (S28):** a contagem de filtros ativos no botão ("Filtros · 2"); termina em "Limpar"
  (datas, categoria e preço) e "Mostrar N eventos", com N atualizado a cada mudança.
- **Grade:** 4 colunas no desktop. Quem continua desliza para o lugar novo, quem sai some e quem chega
  sobe; com menos movimento, só troca. Enquanto a resposta não chega, a lista anterior continua lá;
  se ela falhar, um aviso com "Tentar de novo", sem apagar a lista.
- **Quando,** no fuso `America/Sao_Paulo`: Hoje; Amanhã; Este fim de semana (sexta a domingo
  desta semana; no sábado ou domingo, de hoje até domingo); Esta semana (de hoje até domingo); Este
  mês (de hoje até o fim do mês); Escolher datas (intervalo).
- **Preço,** pelo menor preço à venda do evento: Até R$ 100, R$ 100 a R$ 200, Acima de R$ 200.
- **Seletor de cidade:** busca, "Usar minha localização" (S24), "Todo o Brasil" e as cidades com
  eventos nos filtros aplicados, com a contagem. No Início e no Explorar, filtra a página; nas outras,
  abre o Explorar na cidade.
- **Sem resultado:** título com os filtros ("Nenhum evento hoje em Recife, PE") e até duas sugestões
  (S7), cada uma com a contagem, que aplicam o filtro sugerido.

### Início (16C)

- **Destaques:** até 5 (S10, S29), selo "Em alta". Sem nenhum evento com capa, a página começa na
  lista.
- **Eventos:** a lista acima, com 8 eventos em cartões, e "Ver os N eventos".
- **Faixa para produtores** (S32).
- **Pelas cidades:** as 6 cidades com mais eventos à venda; o fundo é a capa desfocada do evento
  mais vendido de cada uma (sem foto de cidade). Tocar escolhe a cidade e leva à lista.
- **Recém-anunciados:** até 4 publicados nos últimos 14 dias, por `publishedAt`; "Ver tudo" abre o
  Explorar.
- Destaques, lista e recém-anunciados são da cidade escolhida.

### Explorar (16C)

- **URL:** `/explore?q=&city=<código IBGE>&when=&from=&to=&category=&price=&sort=`, para compartilhar
  e voltar ao mesmo resultado; muda a cada filtro, sem criar uma volta para cada um. Valor inválido é
  ignorado. No Início, os mesmos parâmetros sem `city` nem `q`.
- **Lista:** 12 por página, com "Mostrando 12 de N eventos" e "Carregar mais eventos"; em linhas no
  celular, em cartões no desktop.
- **Busca aplicada:** a contagem diz "N eventos à venda para “texto”", com "Limpar busca".
- **Celular:** voltar ao Início e a pílula da busca no topo; abas embaixo.

### Busca (16C)

- Aberta sem texto: "Em alta agora" (os 4 mais vendidos) e 4 cidades. Com texto: até 5 eventos e 3
  cidades, com o trecho achado em destaque, e "Ver os N resultados". Procura no país inteiro.
- Setas e Enter escolhem uma linha; Enter sem escolha abre o Explorar com a busca; Escape fecha e o
  foco volta à pílula.

### Cabeçalho e rodapé (16C)

- **Desktop:** transparente no topo e, ao rolar, uma cápsula de vidro que flutua sobre a página.
- **Celular (Início e Explorar):** o logo, "Entrar" ou a conta, e a pílula da busca com a cidade; ao
  rolar, fica só a pílula, no vidro.
- **Rodapé:** ganha "Explorar eventos" (S16) e aparece no Início e no Explorar nas duas larguras e na
  página do evento no desktop.

### Para produtores (16D)

`/producers`. "Começar a vender" leva a `/producer/start`; sem sessão, a identificação vem antes. No celular, a barra fixa
"Começar a vender" aparece depois da abertura e some na chamada final.

- **Abertura:** "Venda ingressos e receba sem esperar o evento". "Página de vendas, pagamento por Pix, ingresso nominal e
  controle de entrada em uma só plataforma. O valor de cada venda vai direto para a sua conta, sem retenção." Botões
  "Começar a vender" e "Conhecer a plataforma"; embaixo, "Sem mensalidade e sem custo para publicar".
- **Como funciona:** (1) "Página de vendas pronta para divulgar"; (2) "Pagamento por Pix, vendas sob controle"; (3)
  "Ingresso nominal, emitido na hora"; (4) "Controle de entrada pelo celular"; (5) "Saque por Pix quando precisar".
- **Eventos:** "Para eventos de todos os portes".
- **Segurança:** "Segurança para o seu dinheiro e para o seu público": o Access não movimenta o seu dinheiro; saque somente
  para o titular; produtores com identidade verificada; um ingresso, uma entrada.
- **Custos:** "Custos claros, sem mensalidade", com a simulação de receita (preço de R$ 60 a R$ 600, de 10 a 1.000 ingressos).
  Acima de US$ 10 mil, a simulação avisa o limite mensal de pessoa física.
- **Perguntas frequentes:** quanto custa; quando recebo; como faço o saque; em que moeda fica o saldo; quem processa os
  pagamentos; quais documentos; vender como empresa; o que é preciso para a entrada; valor mínimo por ingresso.
- **Chamada final:** "Coloque seu próximo evento à venda".

Os textos completos estão em `apps/web/app/_lib/site/producers-page.ts`. "Para produtores" entra no cabeçalho do site e
"Vender ingressos", no menu da conta, passa a abrir esta página. Na faixa do Início entra "Conhecer a plataforma".

## 7. Regras (critérios de aceite)

| Tema       | Regra                                                                                          | Origem       |
| ---------- | ---------------------------------------------------------------------------------------------- | ------------ |
| Camadas    | O site é aberto; a área do comprador exige sessão; o sistema do produtor nunca aparece no site | D-29         |
| Identidade | Comprador aparece só pelo e-mail; nenhum nome inventado                                        | S3, SPEC-002 |
| Vitrine    | Só eventos publicados e futuros; esgotado com selo; nenhum dado de quem comprou                | S9, RN-010   |
| Filtros    | Toda contagem bate com o resultado do filtro; opção sem resultado some ou fica desabilitada    | S7           |
| Cidade     | Só cidades da base do IBGE com evento à venda; a escolha vale para o site inteiro              | S6, D-30     |
| Textos     | Nenhuma promessa além do que o produto faz; valores vêm da configuração                        | S11          |
| Navegação  | Só o que existe: busca e Para produtores entram com as páginas                                 | S5           |
| Cartaz     | Nada por cima da capa do produtor na lista e nos destaques                                     | S26          |
| Movimento  | Tudo funciona sem movimento e sem vidro, para quem pede menos disso ao aparelho                | SPEC-018     |

## 8. Backend (16B)

Todas as rotas são públicas (`@Public()`) e leem sob a política `events_public_read` (SPEC-004). O que
depende de compras (vendidos, disponibilidade, menor preço à venda, esgotado) sai de funções
`SECURITY DEFINER` de leitura que devolvem só números agregados por evento, como a disponibilidade
da SPEC-004.

- **`GET /api/public/events`** com `q`, `city`, `when` (`today`, `tomorrow`, `weekend`, `week`,
  `month`, `range` com `from` e `to`), `category`, `price` (`lt100`, `100to200`, `gt200`), `sort`
  (`date`, `popular`), `cursor` e `limit` (até 24) → `{ items, nextCursor, total }`. Cada item:
  `{ slug, name, coverUrl, category, startsAt, venueName, city: { code, name, uf }, minPriceCents,
soldOut, producerName }`.
- **`GET /api/public/events/facets`,** com os mesmos filtros → `{ total, when: { today, tomorrow,
weekend, week, month }, categories: [{ category, count }], prices: [{ band, count }] }`; cada
  faceta conta sem o próprio filtro.
- **`GET /api/public/cities?query=&q=&when=&from=&to=&category=&price=`** → até 100 cidades com evento à venda, com a
  contagem, por contagem (sem `query`) ou por nome (com `query`, sem acento).
- **`GET /api/public/home?city=`** → `{ featured, upcoming, recent, cities }`, nas regras do §6;
  `cities` traz, de cada uma, `coverUrl` do evento mais vendido entre os que têm capa, e é sempre do
  país inteiro.
- **Consulta inválida:** `400 invalid_listing_query`. Um evento chamado "Facets" recebe sufixo no slug, para
  não ocupar o caminho das contagens.
- **Números de venda:** `public_listing_numbers()` devolve, por evento, o menor preço à venda, se esgotou e
  os ingressos dos últimos 7 dias, que só ordenam e nunca saem na resposta. Com 500 eventos e 60 mil
  compras, leva 90 ms.
- **Índices e extensão:** `unaccent` no Postgres; índices em `events (status, starts_at)`,
  `events (city_code)` e `events (category)`.
- **"Usar minha localização":** `GET /api/public/cities/nearest?lat=&lng=` → `{ city }`, a cidade com eventos
  mais próxima, com a contagem, ou `null` sem nenhum evento à venda (S23 e S24).
- **`GET /api/public/selling-terms`** → `{ ticketMinPriceCents, withdrawalMinDollarCents, monthlyLimitCents }`: o preço
  mínimo por ingresso, o saque mínimo em centavos de dólar e os US$ 10 mil do mês em centavos de real, ou `null` sem
  a cotação (S40).

## 9. Configuração

Nenhuma variável nova (o R2 vem da SPEC-015). Os tokens da S14 já estão no snapshot
`packages/ui/tokens/figma-tokens.json` desde a 15B; a 16A acrescenta `size/footer-brand` (320, a
marca do rodapé) e `size/account-content` (880, o conteúdo da Conta no desktop), criados no Figma
em 09/10/2026. As capturas de Para produtores ficam em `apps/web/app/_assets/producers/` (S38).

## 10. Testes

- **Backend (16B):** integração da listagem (cada filtro, combinações, busca sem acento, ordem,
  cursor, só publicados e futuros, esgotado), das facetas (cada uma sem o próprio filtro, soma igual
  ao total), das cidades (contagem, busca) e do Início (destaques com e sem vendas, recém-anunciados,
  cidades); nenhum dado de comprador nas respostas.
- **Unitários (web):** intervalos de Quando no fuso de Brasília (inclusive sábado e domingo); faixas
  de preço; URL do Explorar ↔ filtros; sugestões do sem resultado; inicial do avatar a partir do
  e-mail; o baralho dos destaques; o cookie da cidade; cabeçalho por sessão (inclusive a falha do perfil).
- **Ponta a ponta (Playwright, API simulada):** cabeçalho e menu da conta por sessão (visitante,
  quem compra, quem produz); Conta e "Sair"; visitante na área do comprador; abas; Início (datas e
  categorias filtrando a grade, cidade guardada, destaques por seta, teclado e arrasto); Explorar (URL
  ↔ filtros, folha ou janela com "Mostrar N eventos", ordem, carregar mais, falha da API); busca por
  teclado; abrir um evento e voltar com a lista como estava; sem resultado com sugestão; menos
  movimento; Para produtores com "Começar a vender" com e sem sessão.
- **Conferência visual:** cada tela do §5 em 360 e 1440, registrada no PR.

## 11. Fora do escopo

- favoritos, avaliações, recomendações por pessoa e mapa;
- páginas próprias de cidade ou categoria para busca orgânica;
- destaques pagos e anúncios;
- e-mails de divulgação;
- busca por artista ou line-up (o evento não tem esses campos).

## 12. Definição de pronto

- [ ] Telas do §5 e componentes do §5.2 revisados pelo Matheus; questões do §13 respondidas em 07/10/2026.
- [x] 16A: moldura, Conta e a página do evento com o cabeçalho do site e a capa como imagem de
      compartilhamento, com conferência visual (PR #33, 11/10/2026)
      (Meus ingressos e o ingresso, dentro da moldura, são o 9D da SPEC-014).
- [x] 16B: rotas do §8, com testes (24/12/2026).
- [x] 16C: Início, Explorar e a busca com conferência visual em 360 e 1440 (PR #57, 24/12/2026). Não
      conferidos num iPhone.
- [x] 16D: Para produtores, com conferência visual em 360 e 1440 (28/12/2026).
- [ ] Build, lint, typecheck, unitários, integração e ponta a ponta passam.

## 13. Questões resolvidas em 07/10/2026

| #   | Questão                                                                                                                  | Resolução                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Q1  | "Usar minha localização" precisa das coordenadas de cada município. A lista de Localidades do IBGE não traz coordenadas. | O recurso fica. Confirmada na 16B (S23): as sedes municipais das Localidades do Brasil 2022, do IBGE.     |
| Q2  | Para produtores responde "Como o dinheiro vai para o meu banco?" com o saque, que é da SPEC-011, ainda a reescrever.     | A página só vai ao ar com o saque pronto.                                                                 |
| Q3  | A página do evento (SPEC-014, implementada) passa a usar o cabeçalho do site no desktop.                                 | Sim: quem chega por link compartilhado ganha a busca e a vitrine. O checkout fica com o cabeçalho focado. |
