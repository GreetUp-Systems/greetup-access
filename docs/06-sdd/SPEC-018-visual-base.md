# SPEC-018 — Base visual · vidro e gráficos

> **Status:** implementada em 24/12/2026 (18A e 18B, PR #53)
>
> **Versão:** 1.0
>
> **Atualizada em:** 24/12/2026
>
> **Aprovada em:** 24/12/2026 (direção aprovada no protótipo "Base visual do Access")
>
> **Depende de:** SPEC-014 (9E, tokens de movimento e transições de tela), SPEC-015 (15B, Painel) e a
> ponte de design ([`docs/design/README.md`](../design/README.md)).

## 1. Objetivo

Dar ao app inteiro a mesma base de acabamento antes de rever as telas uma a uma: um vidro que se lê sobre
qualquer capa e um gráfico de vendas que responde sozinho às perguntas de quem produz. As áreas seguintes
(site público, Painel, Meus ingressos, criar evento e Recebimento) partem daqui.

## 2. O problema medido

| Onde                                                           | Antes | Depois | Mínimo |
| -------------------------------------------------------------- | ----- | ------ | ------ |
| Texto pequeno na barra de compra, sobre um cartaz claro (Dark) | 2,5   | 5,5    | 4,5    |
| Barra comum do gráfico sobre o cartão (Dark)                   | 1,07  | 3,2    | 3      |
| Barra comum do gráfico sobre o cartão (Light)                  | 1,2   | 3,5    | 3      |

## 3. Decisões

| #   | Decisão                                                                                                                                                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| B1  | **Vidro só no que flutua:** barras, folhas, avisos e controles sobre a capa. Cartões e listas são sólidos.                                                                                                                                             |
| B2  | **Legível sobre qualquer capa:** `glass/surface` deixa passar 17% do fundo no Dark e 16% no Light. Sobre branco ou preto puros, `text/primary` e `text/secondary` passam de 4,5. O título do aviso usa `text/primary`; o tom fica no ícone e na tinta. |
| B3  | **A borda pega a luz:** `glass/light` de um lado, `glass/glow` do outro e `glass/rim` no meio. Onde o navegador liga animação à rolagem, a luz gira com ela.                                                                                           |
| B4  | **A borda entorta o que passa por baixo**, como extra: só no Chromium, o único onde o efeito é seguro, e só nas barras fixas. Nos outros ficam o desfoque, a luz e o movimento.                                                                        |
| B5  | **A barra vira a folha:** no celular, "Comprar ingresso" faz a barra crescer até a escolha, e fechar a devolve ao lugar. Usa as transições de tela da 9E; sem elas, a folha sobe como hoje.                                                            |
| B6  | **A lente escorrega** até a aba escolhida, em vez de sumir de uma e aparecer na outra.                                                                                                                                                                 |
| B7  | **Versão sólida** (`glass/solid`, sem desfoque nem distorção) para quem pede menos transparência no aparelho e para aparelho com até 2 GB de memória, quando o navegador informa. Mesmas medidas.                                                      |
| B8  | **O gráfico tem escala, média e leitura.** A leitura (quando, valor, ingressos e a distância da média) segue o dedo, o mouse ou as setas do teclado e volta à melhor barra. "Ver em tabela" abre os números.                                           |
| B9  | **90 dias viram 13 semanas**, contadas de hoje para trás; a mais antiga tem 6 dias. 7 e 30 dias continuam por dia.                                                                                                                                     |
| B10 | **Números e barras chegam ao valor** quando o período muda, com os tempos da 9E. Com menos movimento pedido, aparecem prontos.                                                                                                                         |

O que já valia continua: a tendência compara com o período anterior. Desde a 15F da SPEC-015, o mesmo
gráfico mostra Vendas ou Ingressos, com o período ao lado e a média embaixo, e os arcos da marca ocupam o
lugar dele até a primeira venda.

## 4. Fontes no Figma

- **Vidro:** "Fundações · Efeitos", seção Vidro (`100:2119`); estilo `Glass/Superfície`; tokens `glass/*`.
- **Gráfico de vendas:** conjunto `626:568`, na página Stat Card. Período = Dias · Semanas, Largura = Desktop ·
  Celular (`626:389`, `626:444`, `626:497`, `626:533`).
- **Telas:** Painel (`284:1571`, `287:11368` no claro, `291:2431` no celular) e a página do evento (`138:322`).

## 5. Entregas

| Parte | Conteúdo                                                                                                          |
| ----- | ----------------------------------------------------------------------------------------------------------------- |
| 18A   | O vidro: tokens, a classe `glass`, a lente das barras, a versão sólida, a barra que vira folha e a lente das abas |
| 18B   | O gráfico de vendas do Painel                                                                                     |

### 18A · Vidro

- **Uma classe:** `glass` (`packages/ui/src/styles/glass.css`) junta superfície, desfoque, sombra e borda. Nenhum
  componente repete essas propriedades. A tinta do aviso vem por cima, pela imagem de fundo.
- **`<GlassLens>`** desenha no navegador o mapa de distorção do tamanho da barra e o refaz quando ela muda de
  tamanho. Usam: Barra de abas, Barra de ações, barra de compra e barra do ingresso pronto.
- **`data-glass="solid"`** no `<html>` liga a versão sólida; `prefers-reduced-transparency` também, só com CSS.
- **Nada muda de lugar:** a borda não ocupa espaço, como no Figma.

### 18B · Gráfico

- **Agrupamento, escala e textos** são funções puras em `_lib/producer/sales-chart.ts`. A escala usa passos de
  1, 2 ou 5 × 10ⁿ, com 2 a 4 linhas.
- **Média:** o total do período dividido pelas barras, contando os dias sem venda.
- **Leitura:** "Hoje, até agora" e "Esta semana" na última barra, que ainda não fechou. "melhor dia", "na média"
  ou "40% acima da média" nas outras.
- **Teclado e leitor de tela:** o gráfico recebe foco, as setas andam pelas barras e cada passo diz a mesma
  leitura. A tabela traz todos os números.
- **Sem venda no período:** a escala some, ficam a linha de base e as datas, sem leitura nem média.
- **API:** nenhuma mudança; `daily` já traz ingressos e valor (SPEC-015 15A).

## 6. Testes

- **Unitários:** semanas de 90 dias, escala, média, textos da leitura e rótulos de data; o vidro sólido por memória.
- **Navegador (360 e 1440):** a barra vira folha e volta; a compra continua igual; a leitura pelo mouse e pelo
  teclado; 90 dias em 13 barras; a tabela; menos transparência deixa o vidro sólido; nada rola para o lado.
- **Contraste medido na tela**, com cartaz claro por baixo da barra.
- **Conferência visual** em 360 e 1440 contra os nós do §4, registrada no PR.
- **Fluidez:** no navegador de teste, com o processador até 8 vezes mais lento, o vidro anterior, o novo e o
  sólido ficaram em 60 quadros por segundo. Isso não mede a placa de vídeo de um celular, e o Matheus
  decidiu seguir sem essa medição (24/12/2026). Se alguém relatar tela travando, o corte da B7 sobe.

## 7. Fora do escopo

- Rever as telas de cada área: vem depois, uma por vez.
- Venda chegando ao vivo no Painel (SPEC-012).
- Gráficos além do de vendas.
