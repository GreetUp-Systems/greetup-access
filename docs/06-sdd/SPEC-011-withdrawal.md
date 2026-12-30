# SPEC-011 — Saldo e saque por Pix

> **Status:** aprovada, implementada (11A e 11B) e validada no staging
>
> **Versão:** 1.3 (a transação da BlindPay vale 30 segundos, não 5 minutos: o primeiro saque real era recusado por nós); 1.2 (11B: nós do Figma, o saldo durante uma pendência e o que a tela faz quando a cotação vence); 1.1 (ajustes da 11A: endereços em `/producers/me`, resposta que nunca chega e códigos de erro); 1.0 (reescrita: saque é payout da BlindPay; absorve a SPEC-010)
>
> **Atualizada em:** 29/12/2026
>
> **Aprovada em:** 28/12/2026
>
> **Depende de:** SPEC-003, SPEC-005, SPEC-013, SPEC-015.

## 1. Objetivo

O produtor vê quanto tem das vendas e saca por Pix para a própria conta, sem sair do Recebimento.

## 2. Decisões consumidas

- **D-09, D-12 e RN-009:** o dinheiro já é do produtor e está na carteira dele. O Access não guarda, não move e
  não segura: só monta o pedido que o produtor assina.
- **D-10:** a origem do saque é a carteira do produtor, registrada na BlindPay no cadastro.
- **D-24:** a conta do Access paga a taxa da rede; a carteira do produtor não tem XLM.
- **D-28:** a carteira assina no navegador; o servidor nunca pede assinatura em nome do usuário.

## 3. O que foi medido

Na instância de testes do staging, em 28/12/2026, com uma carteira descartável:

- **Tarifa:** 0,1% + US$ 0,10 por saque, já descontados na cotação. A de produção pode ser outra: vem sempre da
  cotação, nunca de um valor fixo no código.
- **Valor exato:** a cotação por `receiver` com `cover_fees: true` entrega exatamente os reais pedidos.
- **Faixa:** US$ 0,10 a US$ 10 mil em testes. A documentação da BlindPay dá mínimo de US$ 10 em produção.
- **Carteira registrada:** saque para o Brasil só sai de carteira registrada no produtor; senão, `400
WALLETS_SENDER_NOT_REGISTERED`. O registro do cadastro (SPEC-003) já atende.
- **Quem envia:** `/payouts/stellar/authorize` devolve uma transação de um pagamento, com origem na carteira do
  produtor e validade de 30 segundos. Assinada só pelo produtor, a rede recusa (`400 BLOCKCHAIN_TX_FAILED`, falta de
  XLM). Dentro de um envelope com a taxa paga por outra conta (_fee bump_), a BlindPay envia e cria o saque.
- **Enviar nós mesmos antes é proibido:** no teste, o dinheiro saiu da carteira e o saque não foi criado.
- **Pedido repetido:** a mesma cotação não gera dois saques (`400 QUOTES_ALREADY_USED`).
- **Chave Pix:** formato errado é recusado na hora; chave que não existe, só no pagamento. A resposta não diz de
  quem é a chave.
- **CPF do produtor:** a BlindPay o devolve mascarado, só com os seis números do meio (`***.999.999-**`).
- **Cotação sem criar saque:** `POST /quotes/fx` dá a cotação, a tarifa da instância e quanto um valor vira em reais já
  com a tarifa descontada. Pede ao menos US$ 5.
- **`failed`:** o dinheiro fica com a BlindPay e não volta sozinho.
- **`refunded`:** em produção, a BlindPay diz que o Pix recusado volta sozinho para a carteira. Em testes o status
  chega, mas nada volta na rede.

## 4. Decisões desta SPEC

| #   | Decisão                                                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W1  | **A chave Pix é só o CPF verificado do produtor.** Quem invadir a conta não consegue mandar o dinheiro para outra pessoa, e o destino bate com o declarado à BlindPay, "transferência entre contas próprias". |
| W2  | **O saldo é o que está na rede**, lido da carteira a cada consulta. O banco nunca guarda saldo nem o calcula das vendas.                                                                                      |
| W3  | **Reais na frente, dólar digital embaixo.** O valor em reais é estimado pela cotação do momento, e a tela diz que ele muda até o saque. Sem cotação, a tela mostra só o dólar.                                |
| W4  | **O Access não cobra pelo saque.** A cotação vai sem `partner_fee_id`. O produtor paga a tarifa da BlindPay, mostrada antes de confirmar.                                                                     |
| W5  | **O produtor digita quanto quer receber** e recebe exatamente isso. "Sacar tudo" zera o saldo e a tarifa sai do valor.                                                                                        |
| W6  | **Mínimo de US$ 10 em todos os ambientes**, o da produção, para o staging se comportar igual. O máximo vem da BlindPay.                                                                                       |
| W7  | **O saque é criado antes de o dinheiro sair:** a BlindPay recebe a transação assinada, cria o saque e envia. O servidor nunca envia essa transação à rede.                                                    |
| W8  | **O servidor confere a transação antes de pedir a assinatura** (§6). Diferente do cotado em qualquer ponto, não há assinatura.                                                                                |
| W9  | **Um saque em andamento por vez**, até a BlindPay aceitar ou recusar o pedido.                                                                                                                                |
| W10 | **A tela só diz que o dinheiro voltou quando ele está no saldo.** "Devolvido" conta o que a BlindPay informou; "Não concluído" mostra o código do saque, porque depende dela.                                 |

## 5. Banco (11A)

- `blindpay_customers`: `external_bank_account_id` (único) e `pix_document_masked` (`•••.456.789-••`). O CPF inteiro
  não é gravado nem vai para o log.
- `withdrawals`: `id`, `producer_id`, `blindpay_customer_id`, `status`, `external_quote_id` (único),
  `quote_expires_at`, `sender_amount` (centavos de dólar), `receiver_amount` (centavos de real), `commercial_rate`,
  `blindpay_rate`, `prepared_envelope_xdr`, `signed_envelope_xdr`, `transaction_hash` (único), `external_payout_id`
  (único), `failure_code`, `provider_updated_at`, `submitted_at`, `settled_at`, `created_at`, `updated_at`.
- Estados: `quoted` → `signing` → `submitting` → `processing` ou `on_hold` → `completed`, `failed` ou `refunded`.
  `not_sent` encerra o que a BlindPay recusou sem mover dinheiro.
- Um saque aberto (`quoted`, `signing` ou `submitting`) por produtor, por índice único parcial. Cotar de novo troca o
  que ainda não foi assinado; `submitting` nunca é trocado.
- RLS forçado: o produtor lê e escreve os próprios. A role do webhook lê só os identificadores e o estado, e
  escreve só o estado, o código da falha e as datas.

## 6. API (11A)

- `GET /api/producers/me/balance`: saldo em dólar, estimativa em reais, quanto daria para receber sacando tudo e cotação
  (os três nulos quando a BlindPay não responde), mínimo, CPF mascarado (nulo antes do primeiro saque) e se o saque está
  liberado. Conta não aprovada ou com pedido de informações pausando: `paused`. A cotação vem de `/quotes/fx`.
- `PUT /api/producers/me/pix-account`: `{ "document": "..." }`, uma vez, antes do primeiro saque. Confere os dígitos
  verificadores e compara os seis números do meio com os que a BlindPay mostra do produtor. Iguais, cadastra a chave.
  Se a BlindPay não mostrar os seis, recusa em vez de cadastrar sem conferir. Erros: `400 invalid_document`;
  `409 document_mismatch`; `503 document_check_unavailable`.
- `POST /api/producers/me/withdrawals`: `{ "receiveCents": 50000 }` ou `{ "all": true }`. Devolve o saque cotado: quanto
  recebe, quanto sai, tarifa, cotação e validade. Erros: `409 pix_account_missing`, `409 withdrawals_paused`,
  `409 withdrawal_in_progress`, `422 below_minimum`, `422 above_maximum`, `422 insufficient_balance`.
- `POST /api/producers/me/withdrawals/:id/authorize`: pede a transação à BlindPay, confere e devolve o hash para
  assinar. Cotação vencida: `409 quote_expired`, e a tela cota de novo sem confirmar sozinha.
- `POST /api/producers/me/withdrawals/:id/signature`: `{ "hash", "signature" }`. Confere a assinatura, monta o envelope
  com a taxa paga pelo Access e pede o saque à BlindPay.
- `GET /api/producers/me/withdrawals` e `/:id`: lista e detalhe.

**A transação da BlindPay só é aceita se:** a rede for a configurada; a origem for a carteira do produtor; houver uma
operação só, um pagamento, sem outra origem; a moeda for a configurada; o valor for exatamente o cotado; o destino for
o endereço da BlindPay naquela rede (na Testnet, o emissor do USDB); restarem ao menos 10 segundos de validade, para a
assinatura chegar à rede a tempo.

Senão, `502 withdrawal_payment_unexpected`, com log de erro. Cada cotação é um saque novo: confirmar um que já foi
trocado responde `404` ou `409 withdrawal_stale`.

**Resposta perdida:** o envelope assinado é gravado antes da chamada, e a chamada leva uma `Idempotency-Key` derivada
do saque. Sem resposta, o saque fica em `submitting` e, passados 40 segundos, a leitura seguinte repete a mesma chamada,
com a mesma chave. Se a cotação já foi usada, o saque é encontrado na BlindPay pela cotação. Nenhum caminho cria uma
cotação nova para um saque em `submitting`.

**`not_sent`** só depois de conferir que nem a BlindPay nem a rede têm o saque, em dois casos: a BlindPay recusou, ou
ninguém respondeu e a transação já venceu. Se a rede tiver o pagamento e a BlindPay não, o saque continua em
`submitting`, com log de erro. Ler um saque em andamento também consulta a BlindPay, para um aviso que não chegou.

**Webhook** (`payout.new`, `payout.update`, `payout.complete`): encontra o saque pelo código ou pela cotação, e o
`status` decide. Versão mais antiga que a gravada é ignorada. `completed` ainda pode virar `refunded` ou `failed`: o
banco pode devolver um Pix já entregue. Saque de cotação desconhecida é registrado e ignorado. `failed` gera log de
erro, para o Access procurar a BlindPay.

O webhook do staging hoje só assina os eventos de cadastro e de compra (RB-008, passo 7): os três do saque entram lá e no
runbook antes do primeiro saque.

Nenhum evento de domínio nesta SPEC: não há consumidor.

## 7. Telas (11B)

Protótipo de 28/12/2026. No Figma: componentes na página "Saldo e saque"; telas nas seções "Saldo e saque · Desktop"
(`737:30866`) e "Saldo e saque · Celular" (`737:30867`) da página Produtor.

- **Recebimento**, com a verificação aprovada: o saldo, "Sacar por Pix", os saques e a explicação do dólar digital. As
  outras fases do Recebimento seguem como na SPEC-015. Uma pendência da BlindPay com a conta já aprovada antes não
  esconde o dinheiro: o saldo fica, com o aviso em cima; pausada, sem sacar; aprovada com pedido aberto, sacando.
- **Primeiro saque:** confirma o CPF, uma vez. A tela lembra que ele precisa estar cadastrado como chave Pix no banco.
- **Sacar** (`/producer/receiving/withdraw`): o valor grande, "Sacar tudo" e o resumo com o que recebe, a tarifa, o que
  sai do saldo, a cotação e por quanto tempo ela vale. O botão repete o valor. Quando a cotação vence com a tela aberta, ela é pedida de novo; confirmar é sempre um toque
  de quem está vendo o valor.
- **Envio:** autorizado, recebido pela BlindPay, Pix na conta. Depois do segundo passo dá para sair da tela, e recarregar
  (`?saque=`) continua o acompanhamento.
- **Cadastro refeito** depois de uma recusa: o CPF volta vazio, porque a BlindPay só o devolve mascarado.
- **Outros casos:** sem vendas, abaixo do mínimo, em análise, devolvido, não concluído e saques pausados.

## 8. Testes

- O dinheiro nunca sai sem o saque existir: nenhuma chamada do servidor envia a transação à rede.
- Transação diferente do cotado (valor, destino, moeda, origem, operação a mais): sem hash para assinar.
- Dois pedidos ao mesmo tempo, dois toques em confirmar e resposta perdida: um saque só.
- Webhook repetido, fora de ordem, antes da resposta da criação e de saque desconhecido.
- `completed` que depois é devolvido.
- CPF de outra pessoa é recusado, e também quando a BlindPay não mostra os números para comparar; o CPF não aparece em log nem no banco.
- Outro produtor não lê nem assina o saque; a role do webhook não muda valores.
- BlindPay ou rede fora do ar: o saldo não aparece como zero.

## 9. Fora desta SPEC

- Empresa (CNPJ): entra com o cadastro de empresa.
- Outra chave Pix, outra conta e saque automático.
- E-mail de saque concluído.
- O canal de atendimento para o saque não concluído: definir antes do piloto com dinheiro real.

## 10. Definição de Pronto

- [x] 11A e 11B em PRs próprios, com os testes do §8
- [x] Saque real de teste no staging, com o saldo conferido na Stellar Testnet: dois em 29/12/2026, de R$ 100 (17,75 USDB)
      e R$ 122 (21,63 USDB), concluídos pelos avisos da BlindPay em cerca de um segundo
- [x] Nenhum CPF em log, no banco ou na rede
- [x] Telas comparadas com o Figma em 360 e 1440
