# SPEC-014 — App web · Compra

> **Status:** 9A a 9E implementadas (9D no PR #34, 12/10/2026; 9E em 24/12/2026). A compra foi validada
> no staging em 24/12/2026, antes da 9E; falta ver a 9E num Pix do staging (§11)
>
> **Versão:** 1.10 (os titulares entre a escolha e a revisão, SPEC-019 19B); 1.9 (9F: Meus ingressos no desenho aprovado, M20 a M27, aprovada em 26/12/2026); 1.8 (9E: a compra em movimento e o "Pagamento recebido", M14 a M19, aprovada em 24/12/2026);
> 1.7 (a ativação da conta espera o ingresso sair); 1.6 (cópia recusada pelo navegador e a cidade na página do evento, achados na validação real);
> 1.5 (decisões da 9D que o Figma não fechava, M7–M13); 1.4 (decisões da 9D, M1–M6); 1.3
> (o "Entrar" fica na página; a capa no cartaz passa à SPEC-015 15D; 9D na moldura da SPEC-016 16A)
>
> **Atualizada em:** 27/12/2026
>
> **Aprovada em:** 04/10/2026
>
> **Depende de:** SPEC-004, SPEC-005, SPEC-008 e a ponte de design
> ([`docs/design/README.md`](../design/README.md)).

## 1. Objetivo

Entregar o fluxo do comprador no app web responsivo, do link do evento ao ingresso na conta:
página do evento, escolha do ingresso, identificação por código no e-mail, revisão com a taxa,
Pix, acompanhamento até o ingresso emitido e "Meus ingressos". É também o primeiro uso real do login
Privy no navegador, que valida os fluxos adiados (ativação da conta, e-mail de ingresso pronto).

## 2. Fontes

- **Telas:** página "Compra" do [Design System](https://www.figma.com/design/WYqT9b0lxW4QhWmjuoPblV)
  (§5). Releia cada nó antes de implementar a tela.
- **Fluxo, regras e perguntas:** seção "Access · Fluxo de compra do ingresso" do
  [FigJam](https://www.figma.com/board/2lbuNUP0m7qulZGR9cVALm).
- **Componentes:** [`docs/design/component-map.md`](../design/component-map.md).
- **Backend:** SPEC-004 (evento público), SPEC-005 (compra), SPEC-008 (ingressos, QR e SSE).

## 3. Decisões desta SPEC (04/10/2026)

| #   | Decisão                                                                                                                                                                                                                                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | A taxa aparece antes do Pix: a compra passa a ter dois passos no backend, cotação e depois Pix (SPEC-005 v1.5).                                                                                                                                                                         |
| A2  | A página pública ganha término, local em duas partes e disponibilidade por tipo (SPEC-004 v2.2). O cartaz é a arte padrão da marca; a capa do evento entra nele na SPEC-015 15D, com o envio da capa, e já é a imagem de compartilhamento desde a SPEC-016 16A (revisto em 09/10/2026). |
| A3  | Código legível do ingresso derivado do `tokenId`: `AX-` + 4 dígitos (SPEC-008 v1.3).                                                                                                                                                                                                    |
| A4  | Sem contagem regressiva no Pix até a validade do `pix_code` ser medida: a tela mostra só "Aguardando".                                                                                                                                                                                  |
| A5  | "Meus ingressos" dentro da moldura do site (SPEC-016 16A), com a Barra de abas Início · Ingressos · Conta no celular. Revisto em 06/10/2026: antes, sem a barra de abas.                                                                                                                |
| B   | Telas que o FigJam prevê e o Figma não tem são desenhadas no Figma, no padrão do arquivo, antes da implementação (§6).                                                                                                                                                                  |
| C   | Login Privy sem UI pronta; API chamada direto do navegador; evento renderizado no servidor; sem biblioteca de cache; SSE com `fetch-event-source`; QR gerado no cliente (§7).                                                                                                           |

### Decisões da 9D (09/10/2026)

| #   | Decisão                                                                                                                                                                                                                                                                                                                                                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1  | Meus ingressos agrupa por evento: um cartão com "N ingressos"; o selo do tipo aparece quando todos são do mesmo tipo; "Mostrar ingresso" abre o primeiro, pela emissão.                                                                                                                                                                                                     |
| M2  | Anterior é o ingresso de evento cancelado ou cujo término (sem término, o início) já passou, a mesma regra das abas de Eventos (SPEC-015 §6). Próximos em ordem cronológica; Anteriores do mais recente ao mais antigo, em `?aba=anteriores`.                                                                                                                               |
| M3  | Estados do ingresso: Válido, Emitindo e Cancelado; no evento cancelado o ingresso fica Cancelado e o QR não aparece, mesmo que a API devolva o token. Utilizado entrou com o check-in (SPEC-009 §9); Transferido entra com a transferência. Evento que já passou, não cancelado e sem check-in: o cartão esmaecido, sem o selo de estado, e o ingresso aberto segue Válido. |
| M4  | Ingresso aberto: `[id]` é um ingresso; a tela mostra os ingressos do mesmo evento, com o da rota selecionado, e trocar de ingresso troca a rota. O QR vem de `GET /api/me/tickets/:id`; o voltar leva a `/me/tickets`; emitindo, a tela relê a cada 5 s; no celular, desliza entre os ingressos.                                                                            |
| M5  | O ingresso traz a cidade do evento (SPEC-008 v1.5), mostrada ao lado da data ou do local.                                                                                                                                                                                                                                                                                   |
| M6  | Próximos: o próximo evento no Destaque largo do Cartão de evento e os demais em grade de destaques, 3 por linha no desktop; no celular, o destaque e as linhas. Anteriores: cartões em linha, 4 por linha no desktop e um por linha no celular. A contagem é "Em N dias" até dois dias antes, "Amanhã" na véspera, "Hoje" no dia e "Agora" do início ao fim.                |

### Decisões da 9D que o Figma não fechava (11/10/2026)

| #   | Decisão                                                                                                                                                                                                                                                                                                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M7  | O cartão inteiro abre o primeiro ingresso do evento, pela emissão, como "Mostrar ingresso": os cartões da grade, as linhas do celular e os cartões de Anteriores. "Ver evento", no Destaque largo do desktop, leva à página do evento (`/e/[slug]`).                                                              |
| M8  | O voltar do ingresso aberto leva à aba do evento: `/me/tickets` para um evento Próximo e `/me/tickets?aba=anteriores` para um Anterior (M2). Emenda a M4.                                                                                                                                                         |
| M9  | O local segue o Figma em cada superfície: o Destaque largo do desktop traz o local e o endereço com a cidade; o destaque do celular, a grade e o Ingresso, o local e a cidade; as linhas do celular e Anteriores, a data e a cidade; o cabeçalho do ingresso aberto, o local e a cidade. Parte nula fica de fora. |
| M10 | A API recusando a sessão (`401`) em Meus ingressos ou no ingresso encerra a sessão Privy, e a moldura abre a identificação (SPEC-016 S17), como no sistema do produtor.                                                                                                                                           |
| M11 | No celular, deslizar entre os ingressos usa o `Carousel` do shadcn/ui (embla), com os pontos de paginação. A lista do evento fica no layout de `/me/tickets`, e deslizar troca a rota sem recarregar a tela.                                                                                                      |
| M12 | Teto de 200 ingressos da SPEC-008, com a ordem pela data do evento: quem passar disso perde os eventos mais distantes. Aceito no piloto, como dívida consciente.                                                                                                                                                  |
| M13 | Sem nenhum ingresso, Próximos mostra "Meus ingressos vazio" e Anteriores, "Anteriores vazio"; com ingressos só em Anteriores, Próximos mostra "Sem próximos".                                                                                                                                                     |

### Decisões da 9E · Compra em movimento (24/12/2026)

A direção foi aprovada num protótipo animado e está no Figma, na linha "Compra em movimento" da página
Compra e em "Fundações · Movimento".

| #   | Decisão                                                                                                                                                                                                                                                                                                                                                                                              |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M14 | **Uma peça só:** a placa do QR Code é a mesma do Pix ao ingresso. O Pix se fecha, vira a confirmação e depois o ingresso se abre por cima dela, sem trocar de tela.                                                                                                                                                                                                                                  |
| M15 | **"Pagamento recebido"** é uma etapa própria, entre o Pix e a emissão, com "Não precisa pagar de novo.". Aparece quando a BlindPay avisa que o dinheiro chegou, antes de entregá-lo ao produtor. O ingresso continua saindo só depois da entrega confirmada.                                                                                                                                         |
| M16 | **Entrega demorada:** 2 minutos em "Pagamento recebido" trocam o texto por "Está demorando mais que o normal. Pode fechar esta tela: o ingresso vai para o seu e-mail quando sair.".                                                                                                                                                                                                                 |
| M17 | **O Arco** (o logo com uma luz que o percorre) substitui o ícone de carregar em toda espera da compra, botões incluídos. O botão é um só no app inteiro, então os do produtor mudam junto. Aparece só depois de 200 ms e fica no mínimo 400 ms.                                                                                                                                                      |
| M18 | **Arcos da marca em tela de tarefa:** abrem uma vez, no pagamento recebido e no ingresso pronto, nunca atrás de texto que se está lendo. Emenda o guia da marca, que não os admitia no checkout.                                                                                                                                                                                                     |
| M19 | **Sem biblioteca de animação:** CSS, `canvas` para o QR em movimento e as transições de tela do navegador (View Transitions), que levam a placa e o cartão de uma cena à outra. Navegador sem elas troca a cena de uma vez. Tempos e curvas vêm dos tokens. Só `transform`, `opacity` e traço são animados. Com `prefers-reduced-motion`, as cenas viram trocas de opacidade e o que se repete para. |

### Decisões da 9F · Meus ingressos (26/12/2026)

O desenho aprovado no protótipo de 26/12/2026. Muda a aparência e o caminho até o QR Code; as regras de quem
vê o quê (M1 a M3, SPEC-008) continuam.

| #   | Decisão                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M20 | **Cada evento é um ingresso com canhoto:** o próximo aparece inteiro, com o cartaz, a luz da capa e, no canhoto, "2 ingressos", o tipo e "Mostrar ingresso". Os outros ficam empilhados embaixo no celular, como numa carteira, e em grade de três no desktop. Substitui os cartões da M6. O local é o nome e a cidade ("Casa Fluida · São Paulo") em qualquer largura; o endereço fica na página do evento. Emenda a M9. |
| M21 | **O tocado vira o aberto:** o cartão cresce e o cartaz vai para o lugar dele, na hora, porque a lista já tem tudo menos o QR; voltar faz o caminho inverso. Navegador sem transições de tela, ou com menos movimento pedido, troca de uma vez.                                                                                                                                                                            |
| M22 | **Só o canhoto desliza** entre os ingressos do mesmo evento; o cartaz e os dados ficam. No celular, "Ingresso 1 de 3" e os pontos vão para o alto. Emenda a M11.                                                                                                                                                                                                                                                          |
| M23 | **Na entrada:** tocar no QR Code abre o código sozinho, em tela cheia e clara, com o código e o tipo embaixo, e dali também se passa para o próximo ingresso. A tela fica acesa enquanto ele está aberto, onde o navegador deixa (`navigator.wakeLock`); onde não deixa, nada é dito. Só para ingresso emitido, de evento não cancelado.                                                                                  |
| M24 | **No dia do evento**, a contagem diz quanto falta ("Hoje, começa em 3 h 20 min", e "Acontecendo agora" do início ao fim), e o botão do canhoto vira "Mostrar na entrada", que abre direto a M23.                                                                                                                                                                                                                          |
| M25 | **O estado é o que se vê:** sem o selo "Válido", porque o QR Code já diz isso. Emitindo tem o Arco na placa e no canhoto; Cancelado, o contorno e o carimbo, com "Fale com quem organiza sobre o reembolso."; o que passou, "Já aconteceu". Emenda a M3.                                                                                                                                                                  |
| M26 | **Anteriores** é uma grade de cartazes apagados, 2 por linha no celular e 4 no desktop, com a data e a cidade, ou "Cancelado". Vazios, com os arcos da marca e "Explorar eventos" quando falta ingresso pela frente.                                                                                                                                                                                                      |
| M27 | **O ingresso do fim da compra** (9E) segue com o desenho aprovado lá; juntar os dois é uma decisão à parte.                                                                                                                                                                                                                                                                                                               |

A Conta, na mesma linguagem, está na SPEC-016 (S34).

## 4. Entregas

| Parte | Conteúdo                                                                                                                                     |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 9A    | Backend: compra em dois passos, página pública ampliada, código do ingresso, CORS                                                            |
| 9B    | Base do web: Privy, cliente de API, cabeçalho, identificação, catálogo dos componentes usados                                                |
| 9C    | Compra: evento, escolha, identificação, revisão, Pix e acompanhamento                                                                        |
| 9E    | Compra em movimento: o estado "Pagamento recebido" na API e no stream, os tokens de movimento, o Arco e as cinco cenas da compra (M14 a M19) |
| 9D    | Área do comprador: Meus ingressos (próximos e anteriores) e o ingresso, na moldura da 16A, e a cidade no ingresso (SPEC-008 v1.5)            |
| 9F    | Meus ingressos no desenho aprovado: o ingresso com canhoto, o aberto, o modo entrada e os anteriores (M20 a M27)                             |

Cada parte é um PR próprio, com a conferência visual 360/1440 registrada. A 9C vem em três:
9C.1, evento e escolha; 9C.2, do "Continuar" até o Pix na tela (criar o pedido, revisar e gerar o
Pix, com os estados de cada passo); 9C.3, o acompanhamento depois do Pix (SSE, pagamento
confirmado, ingresso pronto, pagamento não concluído e a ativação da conta ao confirmar). A 9D vem num
PR, em quatro checkpoints: 9D.0, a cidade no ingresso (SPEC-008 v1.5); 9D.1, as peças do Design System
(Cartão de evento, Controle segmentado, Ingresso Cancelado, carrossel e tokens); 9D.2, Meus ingressos;
9D.3, o ingresso aberto.

## 5. Telas e rotas

| Etapa                       | Rota                                                               | Celular    | Desktop    |
| --------------------------- | ------------------------------------------------------------------ | ---------- | ---------- |
| Página do evento            | `/e/[slug]`                                                        | `138:322`  | `140:931`  |
| Escolher ingresso           | `/e/[slug]` (folha de vidro no celular, cartão lateral no desktop) | `139:928`  | `140:931`  |
| Identificação · e-mail      | sobreposição (tela cheia no celular, janela no desktop)            | `145:1422` | `148:1945` |
| Identificação · código      | idem                                                               | `145:1506` | `148:2183` |
| Quem vai usar (SPEC-019)    | `/checkout/[purchaseId]`                                           | `724:3423` | `725:3900` |
| Revisar pedido              | `/checkout/[purchaseId]`                                           | `145:1592` | `150:2242` |
| Pix                         | `/checkout/[purchaseId]`                                           | `146:2348` | `150:2370` |
| Pagamento confirmado        | `/checkout/[purchaseId]`                                           | `146:2411` | `150:2645` |
| Ingresso pronto             | `/checkout/[purchaseId]`                                           | `146:2500` | `150:2755` |
| Meus ingressos · próximos   | `/me/tickets`                                                      | `146:2582` | `150:2853` |
| Meus ingressos · anteriores | `/me/tickets?aba=anteriores`                                       | `157:2067` | `157:2232` |
| Ingresso                    | `/me/tickets/[id]`                                                 | `154:3551` | `156:2434` |

**9D, revista em 06/10/2026:** as telas da área do comprador passaram para a página "Site público"
(os mesmos nós) e ficam dentro da moldura do site (SPEC-016 16A): cabeçalho do site no desktop e
Barra de abas Início · Ingressos · Conta no celular, menos no ingresso aberto, que fica sem abas
(SPEC-016 S4). O título é "Meus ingressos", e os cartões mostram
a capa do evento (`coverUrl`, SPEC-015 15A), com a arte da marca quando não há capa.

`/checkout/[purchaseId]` é uma tela que evolui sem recarregar (revisão → Pix → confirmado →
pronto), como o FigJam define para "Depois do pagamento". Recarregar a página volta ao estado atual
da compra.

O cabeçalho do desktop tem "Entrar", que abre a mesma identificação com `origin: "login"` e deixa a
pessoa na página em que estava (revisto em 09/10/2026, como a 9C.1 implementou). "Vender ingressos"
fica fora desta SPEC (§12). Desde a SPEC-016 16A, o cabeçalho do desktop é o do site; o checkout
fica com o cabeçalho focado (o logo e a conta). Na 9B, sem tela de produto ainda, a
identificação é conferida no catálogo (`/dev/catalog?identificacao=<estado>`); a validação real do
login acontece no "Entrar" do cabeçalho, na 9C.

## 6. Estados desenhados no Figma (B)

O fluxo previa estes estados sem tela. Foram desenhados em 04/10/2026 na página "Compra", a partir
das telas existentes e só com componentes e variáveis do Design System (linhas em y = 3700 e
y = 4700), e foram revisados no mesmo dia. Os três últimos (código incorreto, reenviar e falha)
vieram na 9B, ao implementar a identificação. O "Evento já começou" e a seção "Política de reembolso" da página do
evento (`138:322`, `140:931`; RN-008) vieram na 9C.1.

| Estado                  | Celular    | Desktop    | Como aparece                                                                                                    |
| ----------------------- | ---------- | ---------- | --------------------------------------------------------------------------------------------------------------- |
| Evento indisponível     | `176:2096` | `176:5567` | Selo "Cancelado" no título; a barra (ou o cartão) diz "Vendas encerradas", sem botão de compra                  |
| Valor mínimo            | `175:1777` | `176:4873` | Só quando o câmbio passa da folga (D-26): toast de atenção na escolha; "Continuar" desabilitado                 |
| Valor máximo            | `236:3660` | `236:4345` | Pedido acima do máximo do Pix: toast de atenção na escolha; "Continuar" desabilitado                            |
| Esgotou na escolha      | `236:3382` | `236:4117` | O tipo acabou ao continuar: o tipo aparece "Esgotado" e um toast de erro pede outro ingresso                    |
| Falha ao continuar      | `236:3904` | `236:4552` | O pedido não foi criado: toast de erro "Não deu para continuar"; "Continuar" segue ativo                        |
| Esgotou                 | `175:2013` | `176:5075` | Toast de erro na revisão ("Nada foi cobrado"); ação "Escolher outro"                                            |
| Total mudou             | `175:4622` | `176:5200` | Toast de atenção na revisão com o novo total; ação "Gerar Pix"                                                  |
| Pagamento não concluído | `175:4806` | `176:5451` | Componente Pix no estado Falhou, com "Tentar novamente" (nova compra)                                           |
| Erro de conexão         | `175:4714` | `176:5324` | Toast de erro ("seu pedido continua reservado"); ação "Tentar de novo"                                          |
| Meus ingressos vazio    | `176:2209` | `176:5667` | "Nenhum ingresso por aqui" e a explicação                                                                       |
| Entrar                  | `176:2292` | `176:5744` | A identificação sem o resumo do pedido, título "Entre no Access"                                                |
| Código incorreto        | `188:2785` | `188:2849` | Caixas com borda de erro e "Código incorreto ou expirado." com ícone, como o Campo de texto                     |
| Reenviar o código       | `190:2901` | `190:3039` | Depois do contador, Botão/Fantasma S "Reenviar o código", centralizado sob as caixas                            |
| Falha na identificação  | `190:2973` | `190:3236` | Toast de erro "Não deu para continuar", no envio do código ou na confirmação                                    |
| Evento já começou       | `221:3245` | `221:3338` | "O evento já começou · Vendas encerradas", sem selo e sem botão de compra (as vendas param no início, SPEC-004) |

Os estados da 9D foram desenhados em 09/10/2026 na página "Site público" (seções "Área do comprador ·
Estados (9D)" e "Ingresso aberto · Estados (9D)"), com o Destaque largo do Cartão de evento:

| Estado da 9D                      | Celular     | Desktop     | Como aparece                                                                                                     |
| --------------------------------- | ----------- | ----------- | ---------------------------------------------------------------------------------------------------------------- |
| Meus ingressos · Carregando       | `465:18327` | `465:18230` | Título e controle reais; esqueletos no lugar do destaque e dos cartões                                           |
| Meus ingressos · Erro             | `465:18576` | `465:18436` | Toast "Sem conexão" e "Tentar de novo", como no sistema do produtor                                              |
| Meus ingressos · Sem próximos     | `465:18777` | `465:18713` | "Nenhum evento pela frente" e "Os ingressos de eventos que já passaram estão em Anteriores."                     |
| Meus ingressos · Anteriores vazio | `465:18890` | `465:18822` | "Nenhum evento anterior" e "Os eventos que já passaram aparecem aqui."                                           |
| Ingresso · Um ingresso            | `465:7858`  | `465:7844`  | "Seu ingresso" e um item na lista; no celular, sem paginação                                                     |
| Ingresso · Três ingressos         | `465:7881`  | `465:7867`  | "Seus 3 ingressos"; no celular, "Ingresso 1 de 3 · deslize para ver os outros"                                   |
| Ingresso · Emitindo               | `465:7904`  | `465:7890`  | O Ingresso Emitindo; o item da lista com "Código AX-····"                                                        |
| Ingresso · Cancelado              | `465:7927`  | `465:7913`  | O Ingresso Cancelado, sem QR; no desktop, "Este evento foi cancelado. Fale com quem organiza sobre o reembolso." |
| Ingresso · Carregando             | `465:7950`  | `465:7936`  | Esqueletos no topo, na lista e na placa do ingresso                                                              |

Ajustes feitos no Figma em 11/10/2026, ao implementar a 9D:

- **Anteriores sem o selo Utilizado (M3):** o Cartão de evento ganhou a variante Linha · Anterior
  (`480:49`), esmaecida e sem selo, usada em `157:2232` e `157:2067`; Utilizado fica para o check-in.
- **Ponto de paginação** (`480:10`, página "Avatar e indicadores"): os pontos do ingresso no celular,
  antes retângulos soltos, em `154:3551`, `465:7881`, `465:7904` e `465:7927`.
- **Valores na escala:**
  - o cabeçalho da página tem o título centrado no Controle segmentado, e o conteúdo vem 32 abaixo;
  - o rodapé fica 80 abaixo da grade, como a moldura;
  - no ingresso aberto, a coluna tem 736 e fica a 64 do ingresso, como no checkout;
  - selos e contagem usam `space/2-5`;
  - a arte do Destaque usa `size/card-art`;
  - a Linha usa `space/3`;
  - o Controle segmentado usa `size/segmented-control`.
- **Exemplos:**
  - a segunda linha do celular passou a Feira Criativa, na ordem de M2;
  - as datas perderam o zero à esquerda.

### 9F · Meus ingressos

As telas do §5 e os estados da 9D foram redesenhados nos mesmos nós, com o componente Ingresso com canhoto
(`660:652`) e a Fita de ingresso (`661:245`). Novas:

| Estado                | Celular    | Desktop    | Como aparece                                                  |
| --------------------- | ---------- | ---------- | ------------------------------------------------------------- |
| Meus ingressos · Hoje | `663:6457` | `663:6586` | A contagem em destaque e "Mostrar na entrada" no canhoto      |
| Na entrada            | `663:6749` | `663:6769` | O QR Code em tela clara, o código, o tipo e "Ingresso 1 de 2" |

- **Abrir e voltar:** a lista e o ingresso são a mesma área (`/me/tickets` e `/me/tickets/[id]`), que decide pela
  rota o que mostra. O toque troca a rota no histórico do navegador, sem ir ao servidor; abrir o link do
  ingresso, recarregar e voltar pelo navegador dão na mesma tela.
- **Na entrada sem o QR ainda lido** (pelo canhoto, no dia): a placa espera com o Arco, e uma falha oferece
  "Tentar de novo".
- **A contagem do dia** anda de minuto em minuto com a página aberta.

### 9E · Compra em movimento

| Cena                  | Celular    | Desktop    | O que se move                                                                                 |
| --------------------- | ---------- | ---------- | --------------------------------------------------------------------------------------------- |
| Gerando o Pix         | `615:3452` | —          | O Arco na placa; o cartão já tem o tamanho final                                              |
| Esperando o pagamento | `615:3547` | `615:3767` | O QR se monta do centro para fora (800 ms) e para; uma luz dá a volta na placa a cada 3600 ms |
| Pagamento recebido    | `615:3603` | `615:3800` | O QR se fecha (620 ms), o check se risca e o arco se abre uma vez (1500 ms)                   |
| Emitindo o ingresso   | `615:3677` | `615:3874` | A placa desce e o topo do ingresso se abre por cima dela (`duration/cena`)                    |
| Ingresso pronto       | `615:3746` | `615:3892` | O QR do ingresso nasce no lugar do Pix (950 ms); a barra chega por último                     |
| Pix não concluído     | `615:3760` | —          | O QR se fecha e dá lugar ao aviso; o botão começa outro pedido igual                          |

- **O QR pronto nunca se mexe:** a luz passa por fora da placa e da margem de leitura.
- **Texto da espera:** "Abra o app do seu banco e escolha Pix."; aos 30 s, "Esperando a confirmação do
  seu banco. Esta tela muda sozinha."; aos 2 min, "Ainda não recebemos o Pix. Se você já pagou, pode
  fechar: o ingresso vai para o seu e-mail.".
- **Cenas curtas demais para ler:** "Pagamento recebido" fica no mínimo 1200 ms, mesmo que a entrega
  já esteja confirmada, e "Emitindo ingresso", 760 ms, o tempo de o ingresso se abrir. Pagamento,
  emissão e ingresso passam um a um, mesmo que cheguem juntos. Abrir a página numa etapa adiantada
  mostra a cena pronta, sem encenar as anteriores.
- **Leitor de tela:** cada cena é anunciada uma vez, por `aria-live="polite"`; o Arco é decorativo.
- **Vibração:** curta no pagamento recebido e no ingresso pronto, onde o navegador a oferece.

## 7. Arquitetura do app

- **Login:** `@privy-io/react-auth` sem UI pronta (`useLoginWithEmail`): as telas de e-mail e
  código são as do Figma. Depois do código, `POST /api/auth/bootstrap` com `origin: "checkout"` (na
  compra) ou `"login"` (no "Entrar"); no "Entrar", em seguida, a ativação da conta, sem bloquear a
  navegação. Uma sessão que já existia ao abrir a página pula a identificação: só ela é restaurada
  por `GET /api/me`; um login em andamento é concluído pelo bootstrap, nunca pela restauração.
- **Ativação da conta (D-28):** `POST /api/me/stellar/activate`; se responder `signing`, o app assina
  o `hashToSign` com `signRawHash` (`@privy-io/react-auth/extended-chains`, `chainType: "stellar"`,
  endereço da wallet da conta) e envia a `POST /api/me/stellar/activate/signature`; em
  `409 activation_signature_stale`, prepara e assina de novo uma vez. Nada aparece na tela: falha
  fica para a próxima intenção.
- **Identificação:** abaixo de 48em, tela cheia com a Barra superior; a partir de 48em, a janela de
  480 sobre a película (`bg/overlay`). A janela é o `Dialog` do `@access/ui` (shadcn/ui). O reenvio do código libera 60 s depois do envio.
- **API:** o navegador chama a API direto com `Authorization: Bearer <access token>`. A API libera
  as origens de `API_CORS_ORIGINS`.
- **Renderização:** `/e/[slug]` é renderizada no servidor (prévia do link compartilhado e conteúdo
  sem JavaScript); as demais telas rodam no cliente.
- **Dados:** cliente de API tipado e hooks simples, sem biblioteca de cache. Erros da API viram
  estados de tela pelo `code` da resposta.
- **Criar o pedido (9C.2):** "Continuar" pede o código antes, se não houver sessão; depois,
  `POST /api/purchases` com uma `Idempotency-Key` por tentativa (a mesma numa repetição) e
  `/checkout/[purchaseId]`. Os erros ficam na escolha (§6): `purchase_below_minimum` → Valor mínimo;
  `purchase_above_maximum` → Valor máximo; `ticket_type_sold_out` → Esgotou na escolha, com a
  disponibilidade relida; `event_not_on_sale` → a página relê o evento e mostra o encerramento; os
  demais e a falha de rede → Falha ao continuar.
- **Revisar e gerar o Pix (9C.2):** a revisão lê `GET /api/purchases/:id`; a linha do evento é a
  data e o local (`venueName`), sem a cidade. "Gerar Pix" chama `POST /api/purchases/:id/pix` com
  o `totalCents` exibido: `purchase_total_changed` → Total mudou, com o novo total, e "Gerar Pix"
  confirma; falha de rede ou `payment_provider_unavailable` → Erro de conexão ("Tentar de novo");
  `purchase_expired` → o app cria um novo pedido com o mesmo tipo e quantidade e segue para ele:
  esgotado → Esgotou ("Escolher outro" volta ao evento); total igual → gera o Pix; total diferente
  → Total mudou. `payment_rejected` e `purchase_not_payable` → Pagamento não concluído;
  `purchase_below_minimum` ou `purchase_above_maximum` → volta ao evento com o aviso da escolha.
  Com o Pix gerado, a tela mostra o componente Pix "Aguardando" com o QR e o copia e cola.
- **Copiar:** se o navegador recusa a área de transferência (acontece nos navegadores embutidos, como
  os do Instagram e do WhatsApp), o app tenta o comando antigo de cópia. Se nenhum funciona, o botão
  diz "Não deu para copiar" e o código do Pix fica selecionado: "O código está selecionado acima.
  Copie por ele ou leia o QR Code.". Os botões "Copiar link" do produtor seguem a mesma regra.
- **Local na página do evento:** o nome do local e, abaixo, o endereço com a cidade ("Avenida
  Paulista, 1000 · São Paulo, SP"); a busca do mapa leva os três. Parte nula fica de fora.
- **Checkout sem sessão:** `/checkout/[purchaseId]` aberto sem sessão (expirada ou em outro
  aparelho) abre a identificação com `origin: "checkout"`, sem resumo, e carrega o pedido depois.
  Pedido de outra pessoa responde a página 404.
- **Acompanhamento:** `GET /api/purchases/:id/stream` com `@microsoft/fetch-event-source`; ao ver
  `ticket_issued`, faz a ativação da conta uma vez, sem bloquear (SPEC-005 §12); em `timeout`, ou se o stream
  cair ou for recusado, passa a consultar `GET /api/purchases/:id` a cada 5 s. Em `ticket_issued`,
  lê o primeiro ingresso (`GET /api/me/tickets/:id`) para o QR do "Ingresso pronto" (9C.3).
- **QR Code:** o do Pix (a partir de `pixCode`) e o do ingresso (a partir de `qrToken`) gerados no
  cliente com `qrcode`, em SVG.
- **Formatação:** valores em real e datas em pt-BR, fuso `America/Sao_Paulo`, por `Intl`.

## 8. Regras (critérios de aceite)

Tiradas da tabela "Regras de negócio em cada etapa" do FigJam, com a origem.

| Etapa         | Regra                                                                                                            | Origem        |
| ------------- | ---------------------------------------------------------------------------------------------------------------- | ------------- |
| Evento        | Só evento publicado e com data futura é vendido; cancelado é definitivo e mostra "Evento indisponível"           | SPEC-004      |
| Escolha       | De 1 a 10 ingressos de um tipo por pedido; o contador não passa da disponibilidade                               | SPEC-005      |
| Escolha       | Tipo sem disponibilidade aparece "Esgotado" e não pode ser escolhido                                             | SPEC-004 v2.2 |
| Pedido        | O preço mínimo do ingresso cobre o mínimo do Pix; se o câmbio passar da folga, a escolha mostra "Valor mínimo"   | D-26          |
| Identificação | Código por e-mail antes do Pix; não há conta de convidado                                                        | D-21          |
| Revisão       | Uma única linha "Taxa de serviço", paga pelo comprador; os titulares (SPEC-019)                                  | SPEC-005      |
| Revisão       | O total exibido é o que será cobrado; se a cotação mudar, o novo total é mostrado antes de gerar o Pix           | A1            |
| Estoque       | A reserva vale enquanto o Pix puder ser pago; pedido sem Pix libera o estoque em 10 min                          | SPEC-005      |
| Pagamento     | A confirmação vem do webhook da BlindPay; falha ou devolução libera o estoque e mostra "Pagamento não concluído" | SPEC-005      |
| Emissão       | A compra só fica "emitida" quando todos os ingressos saem; a tela mostra "Emitindo" até lá                       | SPEC-005      |
| Conta Stellar | Ativada por intenção e invisível para o comprador                                                                | D-23          |
| Ingresso      | O QR Code só aparece para ingresso emitido, de evento não cancelado, e só na área logada                         | SPEC-008, M3  |

## 9. Ajustes de backend (9A)

- **SPEC-005 v1.5:** `POST /api/purchases` reserva e cota; `POST /api/purchases/:id/pix` cria o
  Pix, cotando de novo se a cotação venceu e recusando com `409 purchase_total_changed` quando o
  total difere de `expectedTotalCents`.
- **SPEC-004 v2.2:** `endsAt`, `venueName` e `address` no evento; disponibilidade por tipo na
  página pública.
- **SPEC-008 v1.3:** `code` (`AX-0042`) e `event.status` em cada ingresso.
- **CORS:** `API_CORS_ORIGINS` (lista separada por vírgula), obrigatória fora de `development`.

### Pagamento recebido (9E)

- A BlindPay manda `payin.update` quando o acompanhamento do payin muda. `tracking_transaction` com
  `step: "completed"` e `status` diferente de `failed` significa que o Pix chegou; a entrega ao
  produtor vem depois, e só ela leva o payin a `completed`.
- `Purchase` ganha `paymentReceivedAt` (nulo até lá), gravado uma vez, na transação do webhook. O
  `status` não muda: continua `awaiting_payment`, e o ingresso só nasce em `payment_confirmed`
  (SPEC-005 §6). Um `payin.complete` sem aviso anterior grava os dois juntos.
- A visão da compra traz `paymentReceived: boolean`, e o stream emite o estágio `payment_received`
  entre `awaiting_payment` e `payment_confirmed` (SPEC-008 §7).
- `POST /api/purchases/:id/pix` numa compra com `paymentReceivedAt` devolve a visão atual e nunca gera
  outro Pix. Payin devolvido depois do recebimento: o aviso diz "O Pix foi devolvido para você.".
- **Confirmado no staging (24/12/2026):** num Pix real do sandbox, `tracking_transaction` chegou a
  `completed` às 18:08:27 e o `payin.update` entrou no Access no segundo seguinte; a entrega ao produtor
  terminou às 18:13:39. Sem o aviso, a compra segue como antes, direto para a confirmação.

## 10. Configuração

```dotenv
# API
API_CORS_ORIGINS=http://localhost:3000
# Web
NEXT_PUBLIC_API_URL=http://localhost:3001/api
NEXT_PUBLIC_PRIVY_APP_ID=
```

A 9D acrescenta ao snapshot `packages/ui/tokens/figma-tokens.json` estes tokens, criados no Figma em
09 e 11/10/2026:

- `size/feature-art` (560): a arte do Destaque largo do Cartão de evento;
- `size/card-art` (172): a arte do Destaque;
- `size/segmented-control` (328): o Controle segmentado no desktop;
- `size/dot` e `size/dot-active` (6 e 18): o Ponto de paginação;
- `space/2-5` (10): o recuo dos selos e da contagem.

A 9F acrescenta, criados no Figma em 26/12/2026: `size/ticket-stub` (92), `size/ticket-stub-wide` (248) e
`size/ticket-stub-open` (328), o canhoto na lista, deitado e no ingresso aberto; `size/door-code` (440), o QR
Code na entrada; e, para a Conta (SPEC-016 S34), `size/avatar-l` (64) e `size/account-list` (600).

## 11. Testes

- **Unitários (web):** formatação de valores e datas, agrupamento de ingressos por evento, código
  legível, mapeamento de `code` de erro para estado de tela. Na 9D: Próximos x Anteriores (cancelado
  no futuro, evento sem término, em andamento), a ordem de cada aba, a contagem no fuso de Brasília
  (Em N dias, Amanhã, Hoje, Agora), o selo do tipo só com um tipo e o primeiro ingresso pela emissão.
- **Ponta a ponta (Playwright, API simulada por interceptação):** compra feliz até "Ingresso
  pronto"; valor mínimo; esgotado; total mudou; pagamento não concluído; sessão ativa pulando a
  identificação; evento indisponível; Meus ingressos vazio, próximos e anteriores. Na 9D também: sem
  próximos, anteriores vazio e erro com "Tentar de novo"; o ingresso aberto com a troca entre os
  ingressos do evento, o voltar, o emitindo que relê até ficar pronto e o evento cancelado sem QR.
- **Casos de borda da 9D (11/10/2026):** trocar de ingresso com uma leitura em andamento nunca mostra o
  QR do anterior; `/me/tickets/<id inválido>` (a API responde `400`) e o ingresso de outra pessoa
  (`404`) abrem a página 404, não o erro; ingresso emitindo de evento cancelado aparece Cancelado, sem
  reler; evento sem término que já começou é Anterior e nunca "Agora"; a virada do dia no fuso de
  Brasília; `?aba=` inválida abre Próximos; o selo do tipo compara o tipo, não o nome; a API recusando
  a sessão leva à identificação (M10).
- **Na 9E:** o Pix recebido gravado uma vez, sem emitir nem gerar outro Pix, e o aviso de um payin ainda
  desconhecido (integração); a ordem das cenas, mesmo com pagamento e emissão chegando juntos; a página
  reaberta já pronta; os textos aos 30 s e aos 2 min; o Pix devolvido; o cartão do mesmo tamanho enquanto
  gera; nada rolando para o lado; e, com menos movimento pedido, nenhuma animação repetida.
- **Na 9F:** abrir pelo cartão, pela fita e por Anteriores sem ida ao servidor, e o voltar da tela e do
  navegador; o canhoto que desliza e muda a rota; o modo entrada pelo QR e pelo canhoto do dia, com a troca de
  ingresso, o Esc e o foco de volta; nenhum modo entrada para emitindo e cancelado; a contagem do dia por horas
  e minutos; a tela acesa pedida e devolvida; e, com menos movimento pedido, nada animado.
- **Conferência visual:** cada tela em 360 e 1440 comparada com o nó do §5, registrada no PR.
- **Backend (9A):** unitários e integração dos dois passos, da cotação vencida, do total alterado,
  da disponibilidade pública e do código.
- **Validação real:** login Privy pelo navegador, ativação da conta e uma compra na Testnet com
  BlindPay Development, retomando o smoke adiado da SPEC-005 e o 3C da SPEC-003.

## 12. Fora do escopo

- "Vender ingressos" e todo o fluxo do produtor (onboarding, eventos, check-in);
- Perfil e tema claro selecionável pela interface (a Barra de abas vem da moldura da SPEC-016 16A,
  A5);
- transferência de ingresso;
- upload de imagem de capa;
- contagem regressiva do Pix (A4);
- PWA e funcionamento offline.

## 13. Definição de pronto

- [x] 9A: dois passos, página pública ampliada, código do ingresso e CORS, com testes.
- [x] Telas do §6 desenhadas no Figma e revisadas pelo Matheus (04/10/2026).
- [ ] Estados da 9D (§6, 09/10/2026) revisados pelo Matheus. Ajustados no Figma em 11/10/2026 (§6),
      a revisar no PR #34.
- [x] 9B: login, identificação e base do app, com conferência visual (PR #22). Login real validado no app em 05/10/2026 (mesma conta e wallet); a ativação Stellar, recusada pela Privy no servidor, passa a assinar no navegador (D-28).
- [x] 9C: compra de ponta a ponta com a API simulada e conferência visual. 9C.1 (página do evento e escolha do ingresso) no PR #24; 9C.2 (checkout até o Pix) no PR #27, conferida pelo Matheus com a API simulada em 06/10/2026; 9C.3 (acompanhamento até o ingresso pronto) no PR #28.
- [x] 9D: área do comprador com conferência visual (PR #34): 9D.0 (cidade no ingresso), 9D.1 (Design
      System), 9D.2 (Meus ingressos) e 9D.3 (ingresso aberto).
- [x] 9F: Meus ingressos no desenho aprovado, com testes e conferência visual em 360/1440 (26/12/2026).
- [x] Build, lint, typecheck, unitários, integração e ponta a ponta passam (12/10/2026).
- [ ] Validação real na Testnet executada (§11).
