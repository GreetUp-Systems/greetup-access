# SPEC-009 — Entrada no evento (check-in online)

> **Status:** aprovada; 9A, 9B e 9C implementadas; falta a validação real no staging
>
> **Versão:** 2.3 (9C: ingresso utilizado, Painel e o nome do titular na entrada, SPEC-019); 2.2 (ajustes da 9B: nós do Figma, endereços do leitor, sem câmera e os textos); 2.1 (ajustes da 9A: nomes na API, evento sem porta e o que fica fora do log); 2.0 (reescrita para a
> fase 1, só online)
>
> **Atualizada em:** 27/12/2026
>
> **Aprovada em:** 27/12/2026
>
> **Bloco:** 8 do [`OVERVIEW.md`](./OVERVIEW.md) · **Depende de:** SPEC-006, SPEC-008, SPEC-014, SPEC-015.
> [Versão anterior arquivada](../_archive/06-sdd/SPEC-009-checkin.md)

## 1. Objetivo

O produtor lê o QR Code de quem chega, com a câmera do celular, e sabe na hora se a pessoa entra. Cada
ingresso entra uma vez. Quem está na porta vê quantas pessoas entraram, e quem comprou vê o próprio
ingresso virar "Utilizado".

O funcionamento sem internet é da fase 2 (D-19) e fica fora desta SPEC.

## 2. Decisões consumidas

- **D-14:** a entrada grava `checkin.registered` no Outbox, na mesma transação.
- **D-15:** nenhum worker novo; o consumidor da fila `tickets` ganha um segundo job.
- **D-16/D-17:** leitura direta do Postgres; as telas consultam por polling, sem SSE.
- **D-19:** só online. **D-20:** só o próprio produtor opera; sem conta de equipe.
- **D-24:** a conta da plataforma assina e paga o `check_in` na Stellar.
- **RN-002:** um ingresso entra uma vez e depois não pode ser transferido.
- **RN-010:** nada pessoal na rede; o contrato recebe só o número do ingresso.
- **SPEC-008 §6:** o QR é o token `AT1.…`, assinado para o dono atual.

## 3. Decisões desta SPEC

| #   | Decisão                                                                                                                                                                                                                                                                                                                                                                    |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | **Leu, entrou.** O ingresso válido é registrado na leitura, sem toque de confirmação, e o leitor segue sozinho para o próximo em 2,2 s. Com o nome do titular na tela, o resultado espera o toque em "Próximo ingresso", para dar tempo de conferir o documento (SPEC-019 T7). Não há desfazer: a entrada é definitiva também no contrato.                                 |
| C2  | **A porta tem hora.** Abre 12 h antes do início e fecha 12 h depois do término; sem término, 24 h depois do início. Fora disso, a API recusa: um teste de leitura na véspera não gasta o ingresso de ninguém. Evento cancelado ou em rascunho não tem porta.                                                                                                               |
| C3  | **Quem decide é o banco; a rede registra depois.** A resposta sai assim que a entrada é gravada no Postgres. O registro na Stellar corre na fila e não segura a porta.                                                                                                                                                                                                     |
| C4  | **Emitir vem antes de registrar.** As duas operações usam a mesma conta e a mesma fila, uma por vez. O job de entrada tem prioridade menor, para que quem compra durante o evento não espere a fila da porta.                                                                                                                                                              |
| C5  | **Código digitado pede conferência.** O código (`AX-0042`) é sequencial e não prova nada sozinho. Ao digitar, o produtor vê o titular, o tipo e o e-mail mascarado (`mar•••@gmail.com`), confere o documento e só então libera; sem titular, confere o e-mail da compra. Pelo QR aparece o nome do titular, e o CPF mascarado quando o evento pede; de quem comprou, nada. |
| C6  | **Leitura repetida por falha de rede não vira "já utilizado".** Cada leitura leva um `attemptId` do navegador; a mesma tentativa, repetida, recebe a mesma resposta.                                                                                                                                                                                                       |
| C7  | **Ingresso de outro produtor é "inválido",** sem código nem nome do evento. "Outro evento" só aparece quando o evento é do mesmo produtor, e então diz qual.                                                                                                                                                                                                               |
| C8  | **Vários celulares na porta** funcionam com o produtor logado em cada um. Duas leituras simultâneas do mesmo ingresso liberam uma só.                                                                                                                                                                                                                                      |
| C9  | **"Entrada" na navegação**, entre Eventos e Recebimento, no computador e no celular. É o nome usado nas telas; "check-in" fica no código.                                                                                                                                                                                                                                  |

## 4. Entrega em três partes

| Parte | Conteúdo                                                                        |
| ----- | ------------------------------------------------------------------------------- |
| 9A    | Banco, API da entrada e registro na Stellar                                     |
| 9B    | Tela Entrada, leitor e código digitado, no sistema do produtor                  |
| 9C    | O lado de quem entra (ingresso Utilizado) e o atalho no Painel no dia do evento |

Cada parte é um PR próprio.

## 5. Banco (9A)

```prisma
enum TicketCheckInMethod {
  QR   @map("qr")
  CODE @map("code")
}

model TicketCheckIn {
  id              String              @id @default(uuid()) @db.Uuid
  ticketId        String              @unique @map("ticket_id") @db.Uuid
  eventId         String              @map("event_id") @db.Uuid
  producerId      String              @map("producer_id") @db.Uuid
  attemptId       String              @map("attempt_id") @db.Uuid
  method          TicketCheckInMethod
  checkedInAt     DateTime            @default(now()) @map("checked_in_at") @db.Timestamptz(3)
  chainTxHash     String?             @map("chain_tx_hash") @db.VarChar(64)
  chainRecordedAt DateTime?           @map("chain_recorded_at") @db.Timestamptz(3)

  @@index([eventId, checkedInAt])
  @@map("ticket_check_ins")
}
```

- O `@unique` em `ticket_id` é a regra de entrada única. A gravação usa `INSERT … ON CONFLICT DO NOTHING`
  e lê a linha existente quando não insere.
- `ENABLE` e `FORCE ROW LEVEL SECURITY`.
- `access_app_runtime`: `SELECT` e `INSERT`, só com `producer_id` do contexto; a policy de inserção exige
  que o ingresso exista, esteja `issued` e seja do mesmo evento e produtor. Sem `UPDATE` nem `DELETE`:
  a API não consegue apagar uma entrada. O dono do ingresso lê a entrada do próprio ingresso.
- `access_worker`: `SELECT`, e `UPDATE` só de `chain_tx_hash` e `chain_recorded_at`.
- `tickets` não muda: "utilizado" é a existência da entrada, sem estado duplicado.

## 6. API (9A)

Todas exigem sessão e perfil de produtor e rodam no contexto do produtor. Como esse contexto também
enxerga ingressos que o próprio usuário comprou, toda consulta filtra por evento **e** produtor. Evento
de outro produtor ou inexistente responde `404 event_not_found`.

`EventSummaryView` ganha `door: { opensAt, closesAt } | null` (`null` para rascunho e cancelado), a única
fonte do horário da porta para as telas.

### `GET /api/events/:id/entry`

```json
{
  "door": { "state": "not_open | open | closed", "opensAt": "ISO-8601", "closesAt": "ISO-8601" } | null,
  "sold": 120,
  "entered": 38,
  "ticketTypes": [{ "id": "uuid", "name": "Pista", "sold": 90, "entered": 29 }],
  "firstEntryAt": "ISO-8601 | null",
  "lastEntryAt": "ISO-8601 | null",
  "recent": [{ "code": "AX-0038", "ticketType": "Pista", "holderName": "string | null", "checkedInAt": "ISO-8601" }]
}
```

`sold` conta os ingressos do evento; `recent` traz os 20 últimos, do mais novo ao mais antigo.

### `POST /api/events/:id/check-ins`

Corpo: `{ "attemptId": "uuid", "qrToken": "AT1.…" }` ou `{ "attemptId": "uuid", "code": "AX-0042" }`,
exatamente um dos dois. Toda leitura entendida responde `200` com o resultado:

| `result`       | Quando                                                        | Traz também                        |
| -------------- | ------------------------------------------------------------- | ---------------------------------- |
| `admitted`     | Entrou agora, ou é a mesma tentativa repetida (C6)            | `ticket`, `checkedInAt`, `entered` |
| `already_used` | Já havia entrada, de outra tentativa                          | `ticket`, `checkedInAt`            |
| `other_event`  | Ingresso válido de outro evento do mesmo produtor             | `ticket`, `eventName`              |
| `invalid`      | Formato, assinatura ou código que não vale nesta entrada (C7) | nada                               |

`ticket` é `{ code, ticketType, holderName | null, holderDocumentMasked | null }` (SPEC-019 T7). Porta fora do horário responde `409 door_not_open` ou `409 door_closed`,
com `opensAt` e `closesAt`; rascunho e evento cancelado respondem `409 event_without_door`. Corpo malformado
responde `400 invalid_check_in`.

Ordem: porta, formato do token, ingresso do produtor, assinatura (`TicketQrService.verify` com o dono e o titular
atuais), evento, entrada. A assinatura vem antes do evento, para um token forjado nunca revelar nada. Só a
entrada inserida grava `checkin.registered` (`{ ticketId, checkInId }`,
`deduplicationKey = ticket:<ticketId>:checked_in:v1`). O horário é o do servidor.

O token e o e-mail nunca vão para o log. O código pode aparecer no endereço de uma requisição: sozinho ele
não prova nada (C5).

### `GET /api/events/:id/entry/tickets/:code`

Para o código digitado: `{ code, ticketType, holderName | null, holderDocumentMasked | null,
holderEmailMasked, checkedInAt | null }`, ou `404 ticket_not_found`. O e-mail é o do titular; no ingresso sem
titular, o de quem comprou. Vale só com a porta
aberta. A máscara mostra até 3 letras do nome do e-mail (1,
quando ele tem 3 ou menos) e o domínio inteiro; o e-mail completo não sai da API.

## 7. Registro na Stellar (9A)

- O relay leva `checkin.registered` para a fila `tickets`, job `RecordCheckInJob`, com o id do evento do
  Outbox como `jobId` e prioridade menor que a do `MintTicketJob` (C4). `QueuePublisher.publish` passa a
  aceitar a prioridade.
- O consumidor da fila continua com concorrência 1, porque a conta que assina é a mesma.
- `TicketContractGateway` ganha `checkIn(tokenId): Promise<{ transactionHash: string | null }>`: lê
  `ticket(token_id)` e, se já estiver `checked_in`, devolve `null` sem transação; senão chama `check_in`.
  `AlreadyCheckedIn` (1005) também é sucesso.
- O serviço lê a entrada; com `chainRecordedAt` preenchido, termina. Depois grava hash e horário.
- Falha de rede segue as 8 tentativas com espera crescente. Falha definitiva deixa `chain_recorded_at`
  vazio e um erro no log; a entrada continua valendo. O [RB-008](../04-runbooks/RB-008-staging.md) §8 traz a
  consulta das pendentes.

## 8. Telas do produtor (9B)

Protótipo aprovado em 27/12/2026 e, no Figma, a página "Entrada" (componentes), "Resultado do leitor"
(`123:590`) e, em "Produtor", as seções Entrada · Celular (`715:29145`), Leitor no celular (`715:29718`) e
Desktop (`716:29062`). Rotas: `/producer/entry`, `/producer/entry/[eventId]` e `/producer/entry/[eventId]/scan`; o voltar
do navegador e do celular fecha o leitor.

**Entrada**

- Um evento com a porta aberta: abre direto nele. Mais de um: a escolha, com as capas. Nenhum: o próximo a
  abrir, com o horário; sem próximo, o último que fechou; sem nenhum, o convite para criar evento.
- **Porta aberta:** o arco da marca se enche com quem entrou, "38 de 120 entraram", a contagem por tipo, as
  últimas entradas, "Ler ingressos" e "Digitar código". Relê a cada 5 s com a tela à vista.
- **Antes de abrir:** a hora em que a porta abre no lugar do número, e os ingressos por tipo.
- **Depois:** quantos entraram, primeira e última entrada e quantos não vieram.

**Leitor**, em tela cheia, sempre escuro, nascendo do botão tocado:

- No topo, o evento e a contagem; a lanterna só aparece onde a câmera tem.
- O visor muda de tom com o resultado e nunca é coberto. A cor fica no círculo, no título e no visor.
- No computador, a contagem e as últimas entradas ficam ao lado.

| Resultado         | Texto                                                                                                       | Segue                                             |
| ----------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Conferindo        | "Conferindo"                                                                                                | sozinho                                           |
| Entrada liberada  | O nome e "Confira com o documento da pessoa.", código, tipo e CPF mascarado; sem titular, "Ingresso válido" | "Próximo ingresso"; sem titular, sozinho em 2,2 s |
| Já utilizado      | "Este ingresso já entrou", o nome, código, tipo e "Usado às 21:37"                                          | "Próximo ingresso"                                |
| Outro evento      | "Este ingresso é de Noite de Jazz", código e tipo                                                           | "Próximo ingresso"                                |
| Ingresso inválido | "Este código não vale nesta entrada"                                                                        | "Próximo ingresso"                                |
| Sem conexão       | "Não deu para conferir este ingresso"                                                                       | "Tentar de novo", mesma tentativa                 |
| Porta fechada     | "A entrada fechou às 9h"                                                                                    | "Voltar"                                          |

- Sem resposta em 8 s é "Sem conexão". O texto não afirma que nada foi gravado, porque pode ter sido;
  "Tentar de novo" repete o mesmo `attemptId` (C6).
- O mesmo código parado na frente da câmera não é lido de novo até sair do visor.
- Som curto e vibração no sucesso, duplos na atenção e no erro, onde o aparelho permite. O resultado
  também é anunciado ao leitor de tela; a cor nunca é o único sinal.
- Câmera bloqueada: como liberar, "Tentar de novo" e "Digitar código". Sem câmera no aparelho: abrir num
  celular ou digitar o código.
- Um QR Code que não tem a forma de um ingresso é "inválido" sem consultar a API.
- A tela fica acesa com o leitor aberto; a câmera desliga ao sair e quando a aba fica escondida.

**Leitura do QR:** `getUserMedia` com a câmera traseira e `BarcodeDetector` onde existe. Onde não existe
(Safari, Firefox, Chrome no computador), o pacote [`qr`](https://www.npmjs.com/package/qr) (MIT ou Apache-2.0, sem dependências),
carregado só ao abrir o leitor. A imagem não sai do aparelho.

## 9. Quem entra e o Painel (9C)

- `TicketView.status` ganha `used`, com `checkedInAt`; nesse estado `qrToken` é `null`.
- Ingresso com canhoto (`731:265`, `731:320`): o QR dá lugar a "Utilizado" e "Entrou às 21:42", e "Trocar" some.
  Amplia a M3 e a M20 da SPEC-014.
- Na tela cheia do QR (M23), o ingresso à vista é relido a cada 3 s; ao entrar, o código vira
  "Bom evento!" com a hora (`731:8365`, `731:8388`). A dica passa a "Passe para o próximo ingresso." ou, sem
  outro para entrar, "Pode guardar o celular.". "Mostrar na entrada" abre no primeiro que ainda não entrou.
- No Painel, com a porta aberta, o cartão do próximo evento (`731:1667`) mostra quem entrou, a última entrada,
  "Ler ingressos" e "Ver entrada". Vale até o fim do evento; depois dele, volta o próximo a acontecer.

## 10. Configuração

Nenhuma variável nova: `TICKET_QR_SECRET` e a conta da plataforma já existem.

## 11. Testes

**Unitários:** janela da porta (com e sem término, limites exatos, cancelado, rascunho); máscara do e-mail;
cada resultado e a ordem das verificações; `checkIn` com ingresso já registrado, erro 1005 e falha de rede;
rota e prioridade no relay.

**Integração, com Postgres e Redis reais:**

- duas leituras concorrentes do mesmo ingresso: uma `admitted`, uma `already_used`, uma linha e um evento
  no Outbox;
- a mesma tentativa repetida devolve `admitted` com o horário original;
- QR forjado, de outro dono, de outro evento e de outro produtor;
- produtor que também comprou ingresso de terceiro não o lê na própria porta;
- a role da API não altera nem apaga entradas; outro produtor não vê nada;
- job repetido registra uma vez; emissão passa na frente de entradas em espera.

**Navegador:** cada linha da tabela do §8 com a câmera simulada; o voltar; código digitado, do erro à
liberação; câmera bloqueada; queda de rede com a mesma tentativa; teclado, foco e axe; 360 e 1440.

**Validação real no staging:** um celular lê o outro, um ingresso entra e é recusado na segunda vez, e o
registro aparece na Stellar.

## 12. Fora desta SPEC

Funcionamento sem internet, contas de equipe, desfazer uma entrada, saída e reentrada, lista de
participantes com busca (SPEC-012), leitores USB e transferência entre pessoas.

## 13. Definição de Pronto

- [ ] 9A, 9B e 9C em PRs próprios, com os testes do §11 passando
- [ ] Nenhum ingresso entra duas vezes em nenhum teste de concorrência
- [ ] Entrada registrada na Testnet, com o hash no banco
- [ ] Token e e-mail fora dos logs
- [ ] Telas no Figma e no mapa de componentes, comparadas em 360 e 1440
- [ ] Validação real no staging com dois celulares
- [ ] OVERVIEW, SPEC-008, SPEC-014, SPEC-015 e runbook atualizados
