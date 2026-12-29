# SPEC-012 — Lista de participantes

> **Status:** aprovada e implementada (12A e 12B)
>
> **Versão:** 1.1 (12B: nós do Figma, a barra de abas no celular e o que a lista mostra em cada caso); 1.0 (reescrita: o Painel virou a SPEC-015, o saldo a SPEC-011 e a entrada a SPEC-009; sobrou a lista)
>
> **Atualizada em:** 29/12/2026
>
> **Aprovada em:** 29/12/2026
>
> **Depende de:** SPEC-008, SPEC-009, SPEC-015, SPEC-019.
> [Versão anterior arquivada](../_archive/06-sdd/SPEC-012-dashboard.md)

## 1. Objetivo

O produtor vê quem vai a cada evento, encontra uma pessoa em segundos e leva a lista numa planilha.

## 2. Decisões consumidas

- **D-17:** nada de WebSocket; a lista relê o servidor enquanto a porta está aberta.
- **RN-010:** nome, e-mail e CPF ficam no Postgres, e nunca vão para o log.
- **SPEC-019 T2 e T7:** cada ingresso tem titular com nome, sobrenome e e-mail; o produtor nunca recebe o CPF inteiro.
- **SPEC-009 C2:** a porta abre 12 h antes e fecha depois do evento. É ela que diz se já faz sentido falar em entrada.

## 3. Decisões desta SPEC

| #   | Decisão                                                                                                                                                                                                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P1  | **E-mail completo na lista e no arquivo.** O Access ainda não envia avisos, e o produtor precisa falar com o público se o horário ou o local mudar. Na Entrada, segue mascarado: a tela fica à vista de quem está na porta. |
| P2  | **Quem compra é avisado** na tela dos titulares, antes de preencher: "O organizador recebe esses dados para a entrada e para avisos sobre o evento."                                                                        |
| P3  | **CPF só mascarado,** na tela e no arquivo, e só quando o evento pede.                                                                                                                                                      |
| P4  | **Uma linha por ingresso pago,** com o titular atual. Troca de titular muda a linha. Ingresso vendido antes da SPEC-019 aparece com o e-mail de quem comprou.                                                               |
| P5  | **O arquivo é o que está na tela:** os mesmos filtros e a mesma busca. CSV com `;` e marca de UTF-8, que o Excel em português abre sem ajuste.                                                                              |
| P6  | **A busca vai no corpo da requisição** (`POST`), não no endereço: nome e e-mail no endereço ficariam no log da hospedagem.                                                                                                  |
| P7  | **Evento cancelado mantém a lista.** É quando o produtor mais precisa falar com as pessoas.                                                                                                                                 |

## 4. Entrega em duas partes

| Parte | Conteúdo                                                                                |
| ----- | --------------------------------------------------------------------------------------- |
| 12A   | API: lista com busca, filtros e contagens, e a exportação                               |
| 12B   | Figma e telas: a lista, o detalhe, exportar, o atalho no evento e o aviso a quem compra |

## 5. API (12A)

Só o produtor dono do evento; para os outros, `404 event_not_found`. Filtros, iguais nas duas rotas:

- `query`: até 100 caracteres; cada palavra precisa aparecer no nome, no e-mail ou no código, sem diferenciar acento
  nem maiúscula. "ana rocha" encontra Ana Beatriz Rocha; "74" encontra `AX-0074`.
- `entry`: `entered` ou `not_entered`.
- `ticketTypeId`.

**`POST /api/events/:id/participants/search`**, com os filtros, `cursor` e `limit` (50 por padrão, até 200):

```
{
  door: "not_open" | "open" | "closed" | null,
  total,
  ticketTypes: [{ id, name, sold }],
  counts: { all, entered },
  items: [{ ticketId, code | null, ticketType, holderName | null, email, documentMasked | null, purchasedAt,
            checkedInAt | null }],
  nextCursor | null
}
```

- `total` e `ticketTypes` são do evento inteiro; `counts` segue a busca e o tipo, e não o filtro de entrada, para
  os três números continuarem certos ao trocar de aba.
- Ordem alfabética, sem diferenciar acento; sem titular, no fim. O cursor guarda a última linha, e não a posição: uma
  venda no meio da leitura não repete nem pula ninguém.
- `code` é nulo nos segundos entre o pagamento e a emissão. `door` é nulo em rascunho e evento cancelado.
- Filtro ou cursor inválido: `400 invalid_participants_filter`.

**`POST /api/events/:id/participants/export`**, com os filtros: `text/csv` com nome, sobrenome, e-mail, CPF (só quando o
evento pede), tipo de ingresso, código, compra e entrada, em horário de Brasília. Um valor que o Excel leria como
fórmula (começa com `=`, `+`, `-` ou `@`) leva um apóstrofo na frente. Cada exportação deixa no log o evento e quantas
linhas, sem nenhum dado das pessoas. A resposta nunca fica em cache.

## 6. Telas (12B)

Protótipo de 29/12/2026. No Figma: a linha na página "Participantes" (`746:33603`); as telas nas seções "Participantes · Desktop"
(`747:33516`) e "Participantes · Celular" (`747:34489`) da página Produtor.

- **Endereço:** `/producer/events/[id]/participants`, com "Participantes" no cartão de vendas do evento, também no evento
  cancelado que teve vendas. No celular, a barra de abas fica: a lista e a Entrada se alternam durante o evento.
- **Lista:** busca, tipo de ingresso e, depois que a porta abre, Todos, Entraram e Não entraram ("Não vieram" com a porta
  fechada). No computador, titular, ingresso, compra e entrada; no celular, nome, tipo, código e entrada. As iniciais
  separam a lista.
- **Porta aberta:** relê a cada 5 s com a tela à vista, e quem acabou de entrar se destaca.
- **Detalhe:** janela no computador e folha no celular, com e-mail e código para copiar.
- **Exportar lista:** o que vai no arquivo, quantas pessoas e o cuidado com dados pessoais, antes de baixar.
- **Lista longa:** 50 pessoas por vez; as próximas vêm quando o fim se aproxima.
- **Vazios:** sem vendas ("A lista começa na primeira venda") e sem resultado, com "Limpar busca e filtros".

## 7. Testes

- Busca por parte do nome sem acento, por duas palavras fora de ordem, por e-mail e por código, inclusive com `%` e `_`.
- Contagens certas com cada combinação de filtro; páginas sem repetir nem pular com venda no meio.
- Titular trocado: só o atual aparece. Pedido não pago nunca aparece.
- CSV: acentos, `;` e aspas dentro do valor, fórmula, evento com e sem CPF, os mesmos filtros da tela.
- Outro produtor recebe `404` nas duas rotas; o CPF inteiro nunca sai; nenhum dado de pessoa no log.
- 5 mil ingressos: medir a lista e a exportação. Em 29/12/2026, na máquina de desenvolvimento, 70 ms a página e 100 ms o
  arquivo.

## 8. Fora desta SPEC

- Enviar mensagens aos participantes pelo Access.
- Liberar a entrada pela lista: o código aparece nela e pode ser digitado na Entrada.
- Contas de equipe, e o prazo para apagar os dados depois do evento (decidir antes da produção, com o apoio jurídico).

## 9. Definição de Pronto

- [x] 12A e 12B em PRs próprios, com os testes do §7
- [x] CPF inteiro e dados de pessoas fora da resposta e do log
- [x] Telas no Figma e no mapa de componentes, comparadas em 360 e 1440
- [x] OVERVIEW, SPEC-009 e arquitetura de informação atualizados
