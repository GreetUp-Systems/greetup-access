# SPEC-019 — Titulares dos ingressos

> **Status:** aprovada e implementada (19A, 19B e 19C)
>
> **Versão:** 1.3 (19C: o resultado do leitor espera o toque, quando a troca aparece e o ingresso que cresce com
> o nome); 1.2 (ajustes da 19B: reserva que vence durante o preenchimento, textos de um ingresso só e o CPF já
> travado no evento); 1.1 (ajustes da 19A: quando a trava do Pix passa a valer, a reserva também conta para o CPF, CPF de
> pedido vencido, erros e travas); 1.0 (primeira versão)
>
> **Atualizada em:** 27/12/2026
>
> **Aprovada em:** 27/12/2026
>
> **Depende de:** SPEC-004, SPEC-005, SPEC-008, SPEC-009, SPEC-014, SPEC-015.

## 1. Objetivo

Cada ingresso tem um titular, informado por quem compra, antes do pagamento. O nome aparece na entrada,
para conferir com o documento da pessoa, e no ingresso. Quem comprou pode trocar o titular até a entrada.

## 2. Decisões consumidas

- **D-21:** quem compra se identifica só por e-mail; o titular não precisa ter conta.
- **D-04 e RN-001:** o ingresso continua na carteira de quem comprou. Titular é quem usa, não quem é dono.
- **RN-010:** nome, e-mail e CPF ficam no Postgres; nada disso vai à rede nem à BlindPay.
- **SPEC-005 §8:** o pedido reserva os ingressos por 10 minutos, antes da revisão.

## 3. Decisões desta SPEC

| #   | Decisão                                                                                                                                                                                                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | **Antes do pagamento** (decidido em 27/12/2026): escolha, login, titulares, revisão e Pix. Sem todos os titulares, o Pix não é gerado.                                                                            |
| T2  | **Nome, sobrenome e e-mail sempre; CPF só quando o produtor pede** no evento (decidido em 27/12/2026). Nome e sobrenome são campos separados e obrigatórios: num campo só, a pessoa escreveria de qualquer jeito. |
| T3  | **Os ingressos já estão reservados** enquanto a pessoa preenche, e a tela mostra o tempo que resta. Se vencer, o pedido é refeito com a mesma escolha e o que já foi digitado; se esgotou, a tela diz.            |
| T4  | **"Este é meu"** preenche um dos ingressos com o e-mail da conta e o nome que a pessoa usou da última vez.                                                                                                        |
| T5  | O mesmo e-mail pode se repetir (quem leva os filhos); o mesmo CPF, não, dentro do evento.                                                                                                                         |
| T6  | O pedido de CPF só pode ser ligado antes do primeiro ingresso reservado ou vendido, porque quem já comprou não informou. Desligar pode a qualquer momento; os CPFs já informados são apagados.                    |
| T7  | **Na entrada, o nome é o que mais aparece**, no leitor e no código digitado, também em "Já utilizado". O CPF vai mascarado (`•••.982.247-••`): basta para comparar com o documento.                               |
| T8  | **Trocar o titular é grátis** e feito por quem comprou, até a entrada, sem limite de vezes. Cada troca guarda o titular anterior com data e hora, e gera um QR Code novo: um print do antigo deixa de valer.      |
| T9  | O e-mail do titular ainda não recebe nada. Ele é o contato para enviar o ingresso, quando a transferência entre pessoas existir (SPEC própria).                                                                   |

## 4. Entrega em três partes

| Parte | Conteúdo                                                                              |
| ----- | ------------------------------------------------------------------------------------- |
| 19A   | Banco e API: titulares do pedido, exigência antes do Pix (§6), CPF por evento e troca |
| 19B   | Compra: a tela dos titulares e a revisão; a opção do CPF no evento do produtor        |
| 19C   | Entrada com o nome, titular no ingresso e a troca, junto da SPEC-009 9C               |

## 5. Banco (19A)

- `events.requires_holder_document` (`boolean`, padrão `false`).
- `ticket_holders`: `id`, `purchase_id`, `event_id` (para o CPF único no evento), `position` (de 1 à quantidade), `first_name` (até 60), `last_name` (até 80), `email` (até
  320), `document` (11 dígitos ou nulo), `ticket_id` (nulo até o pagamento; um titular atual por ingresso), `created_at`,
  `replaced_at`. Um titular atual por posição: índice único em `(purchase_id, position)` onde
  `replaced_at` é nulo. A troca encerra a linha atual e cria outra, na mesma transação.
- CPF único entre os titulares atuais do evento, por índice parcial. Pedido vencido ou que falhou não segura o
  CPF: quem salva o mesmo CPF depois apaga o dele (`release_lapsed_holder_documents`). O pedido de outra pessoa
  só solta o CPF um minuto depois de vencer, por causa de um Pix que ainda estivesse sendo criado.
- Um CPF repetido é pulado pelo banco (`ON CONFLICT DO NOTHING`) em vez de falhar no índice: o erro do índice
  escreveria o número no log do Postgres.
- A confirmação do pagamento liga cada ingresso criado ao titular da mesma posição.
- RLS forçado: o comprador lê e escreve os do próprio pedido; o produtor lê os dos próprios eventos, por
  uma função que só entrega o CPF mascarado (`event_ticket_holders`); a role do webhook só preenche `ticket_id`,
  sem ler nome, e-mail nem CPF.
- **Travas:** ler um ingresso na entrada e trocar o titular se revezam (trava por ingresso); salvar titulares e
  desligar o CPF, também (trava por evento), para nenhum CPF ser gravado depois de apagados.
- Compras anteriores a esta SPEC não têm titular: as telas mostram o código, como hoje.

## 6. API (19A)

- `PUT /api/purchases/:id/holders`: a lista inteira, na ordem dos ingressos, cada titular com
  `firstName`, `lastName`, `email` e, quando o evento pede, `document`, em `{ "holders": [...] }`. CPF enviado
  sem o evento pedir é ignorado, nunca gravado. Aceita só com a compra `initiated`. Erros: `400 invalid_holders`
  com `errors: [{ position, field }]` (vazio quando a quantidade não bate); `409 purchase_expired`;
  `409 holder_document_repeated` com `positions`; `409 purchase_holders_locked` depois do Pix.
- `POST /api/purchases/:id/pix`: sem todos os titulares, `409 purchase_holders_missing`. Vale em todos os eventos
  desde a 19B, junto da tela que os pergunta.
- A visão da compra ganha `reservedUntil` (nulo fora de `initiated`), `requiresHolderDocument` e `holders`.
- `PUT /api/me/tickets/:id/holder`: troca, para o dono do ingresso, com os campos de um titular, e devolve o
  ingresso com o QR Code novo. Os mesmos dados de novo não mudam nada. Erros: `400 invalid_holder` com `fields`;
  `409 holder_document_repeated`; depois da entrada, `409 ticket_already_used`; ingresso vendido sem titular,
  `409 ticket_without_holder`.
- O token do QR (SPEC-008 §6) passa a cobrir também o titular atual; ingresso sem titular mantém o de hoje.
- `TicketView` ganha `holderName`, o nome e o sobrenome juntos, e `event.requiresHolderDocument`; as respostas da entrada (SPEC-009 §6), `holderName` e
  `holderDocumentMasked`.
- `PATCH /api/events/:id` aceita `requiresHolderDocument`, também na visão do evento; ligar com ingresso
  reservado ou vendido responde `409 event_has_sales`.
- `GET /api/me/holder-suggestion`: nome, sobrenome e e-mail do "Este é meu".

Validação: nome e sobrenome com pelo menos duas letras cada, sem números nem símbolos; e-mail válido; CPF com os dígitos verificadores. Nome, e-mail e
CPF nunca vão para o log. Os espaços a mais saem, e as maiúsculas são acertadas (`MARINA dos santos` vira `Marina
dos Santos`), na tela e na API.

## 7. Telas (19B e 19C)

Protótipo de 27/12/2026. No Figma: componentes na página "Titulares"; telas nas seções "Titulares · Celular"
(`724:3346`, com os avisos em `728:4507`, `728:4592` e `728:4678`) e "Titulares · Desktop" (`725:3899`) da página Compra, e "Titulares · Evento e entrada"
(`725:34327`) da página Produtor.

- **Quem vai usar cada ingresso?** Um ingresso por titular, um aberto por vez. O nome aparece no ingresso
  enquanto é digitado. No topo, o tempo da reserva; no computador, o resumo do pedido ao lado.
  Com um ingresso só, o título é "Quem vai usar o ingresso?".
- **A reserva que vence** enquanto a pessoa preenche é avisada na tela, e só é refeita quando ela segue ("Revisar
  pedido" ou "Gerar Pix"), com o que já foi digitado: refazer sozinha seguraria ingressos numa página
  esquecida. Se esgotou, a tela diz e volta ao evento. Pagamento que não concluiu também refaz o pedido com os mesmos titulares.
- **Revisar pedido** lista os titulares, com "Editar" em cada um. "Aprovação na hora, sem cartão e sem CPF" vira
  "Aprovação na hora, sem cartão".
- **No evento do produtor**, "Dados de quem vai": nome, sobrenome e e-mail sempre, e o CPF para ligar. Com ingresso
  vendido, o CPF já aparece travado, com o motivo; ao desligar, a janela avisa que os informados são apagados.
- **Na entrada**, o nome no lugar de maior destaque; o código digitado mostra o nome junto do e-mail
  mascarado.
  O resultado do leitor não some sozinho quando há nome: quem está na porta confere o documento e toca em
  "Próximo ingresso".
- **No ingresso**, "Titular" e "Trocar", até a entrada e enquanto o evento não passou nem foi cancelado. O
  canhoto cresce com o nome. A troca abre em folha no celular e em janela no computador (`724:4244`,
  `726:34923`); se o ingresso entrou nesse meio-tempo, a janela diz.

## 8. Testes

- Titulares incompletos nunca geram Pix, nem com chamadas concorrentes.
- Reserva vencida durante o preenchimento: refaz o pedido e mantém o que foi digitado.
- Cada ingresso emitido fica com o titular da sua posição, mesmo com o webhook repetido.
- Depois da troca, o QR Code antigo é inválido na entrada e o novo entra.
- Troca e entrada ao mesmo tempo: ou o novo titular entra, ou a troca é recusada, nunca os dois.
- Nome ou sobrenome vazio, com uma letra só ou com número: recusado na tela e na API.
- CPF inválido, repetido no pedido e repetido no evento; o produtor nunca recebe o CPF inteiro.
- Outro comprador e outro produtor não leem nem trocam titulares.

## 9. Fora desta SPEC

- Enviar o ingresso para a conta do titular (transferência na Stellar).
- Meia-entrada e a comprovação dela, idade mínima e limite de ingressos por pessoa.
- Prazo para apagar os dados dos titulares depois do evento: decidir antes da produção, com o apoio jurídico.

## 10. Definição de Pronto

- [ ] 19A, 19B e 19C em PRs próprios, com os testes do §8
- [ ] Nenhum Pix sem todos os titulares
- [ ] Nenhum dado do titular em log, na rede ou na BlindPay
- [ ] Telas no Figma e no mapa de componentes, comparadas em 360 e 1440
- [ ] SPEC-005, SPEC-008, SPEC-009, SPEC-014, SPEC-015 e OVERVIEW atualizadas
