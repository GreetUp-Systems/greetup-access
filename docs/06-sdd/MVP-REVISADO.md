# MVP Revisado — Access

> **Escopo:** camada blockchain, trilho financeiro e camada de aplicação.
>
> **Data original:** 20/08/2026 · **Revisado em:** 22/12/2026 · **Status:** arquitetura vigente

---

## 1. O que é o MVP

**Produtor:** cadastra, faz KYC/KYB, cria eventos, vende ingressos, vê o saldo e saca para a conta
bancária.

**Comprador:** encontra eventos na vitrine, compra com Pix, recebe o ingresso na conta dele, entra
no evento.

**Credenciamento:** no MVP, o próprio produtor escaneia o QR Code e valida o ingresso online. Conta
separada de staff e capacidade offline ficam para fases posteriores (D-19 e D-20).

---

## 2. Arquitetura em uma frase

**Privy cria as carteiras, BlindPay move o dinheiro, e a Stellar guarda o ingresso.**

```
Comprador                                   Produtor
    │ confirma email; paga sem KYC              │ saca
    ▼                                           ▼
┌──────────────────────────────────────────────────────┐
│  BlindPay  ·  dinheiro                               │
│  cada produtor é um customer com KYC próprio         │
│  payin entrega USDC direto na wallet dele            │
└──────────────────────────────────────────────────────┘
    │ webhook payin.complete
    ▼
┌──────────────────────────────────────────────────────┐
│  Stellar  ·  ingresso                                │
│  wallet Privy · NFT (OpenZeppelin) · check-in        │
└──────────────────────────────────────────────────────┘
```

**O que destrava o MVP:** o ingresso não espera o dinheiro chegar. Basta a confirmação do Pix.

**Ambiente vigente de desenvolvimento e validação:** Stellar Testnet. A BlindPay opera com USDB, sua
stablecoin de teste, e o produtor também recebe trustline de USDC de teste. As referências à BlindPay
com USDC abaixo descrevem produção; elas não autorizam uso de Pubnet nesta fase.

---

## 3. Decisões fechadas

### Camada Stellar

| #        | Decisão                                                                                                                                                                                                                                                         | Por quê                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **D-01** | Wallet via **Privy**                                                                                                                                                                                                                                            | Gratuito até 500 MAU — suficiente para validar. Tem MCP, o que acelera o desenvolvimento. Recuperação por email e sincronização entre dispositivos vêm prontas.                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **D-02** | Reservas e taxas patrocinadas por uma conta Stellar do Access; **OpenZeppelin Relayer é o alvo de produção**                                                                                                                                                    | Na criação da conta e trustline, `beginSponsoringFutureReserves` → `createAccount` → `changeTrust` → `endSponsoringFutureReserves` exige assinatura da conta patrocinadora do Access e da wallet do usuário. O signer da conta patrocinadora segue o mesmo modelo em todos os ambientes (D-24); production permanece fechada até a etapa explícita de habilitação de Pubnet/USDC. A reserva mínima fica travada no sponsor e é liberada quando as entradas deixam de exigir patrocínio. Nem produtor nem comprador precisam manter XLM.                                                                                   |
| **D-03** | Ingresso é **extensão do módulo NFT auditado da OpenZeppelin**                                                                                                                                                                                                  | `max_supply`, `owner_of`, `get_owner_tokens`, `transfer`, `burn` já prontos. Só check-in, vínculo com evento e idempotência são código nosso.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **D-04** | Comprador **é dono do ingresso**. Transferência **única**, só para conta válida na plataforma, e ingresso transferido **não é reembolsável**                                                                                                                    | Cobre mercado secundário, lista de credenciamento e o golpe do "transfiro e peço estorno". Transferência errada não tem reversão no MVP.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **D-05** | Transferência exige **assinatura do comprador e da plataforma** (auth-entry signing)                                                                                                                                                                            | Propriedade real com regra aplicável. Funciona com conta clássica `G…`, que é o formato do Privy.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **D-06** | Wallet do comprador criada **depois do OTP e antes do pagamento**                                                                                                                                                                                               | O endereço já existe quando o pagamento confirma e permanece recuperável pelo mesmo email. Sem janela de falha entre "pagou" e "tem ingresso".                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **D-07** | **Recuperação de acesso é responsabilidade do Privy** — email e OTP no MVP                                                                                                                                                                                      | Consequência de D-01.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **D-23** | **Conta Stellar ativada por intenção, sempre com reserva patrocinada.** Login espontâneo: ao entrar na plataforma. Produtor: na criação do perfil, a configuração inicial completa — conta e trustlines. OTP dentro do checkout: só após o pagamento confirmado | A wallet Privy é só um endereço até a ativação, e cada ativação trava ~1 XLM na conta patrocinadora. Ativar quem demonstrou intenção — entrou na plataforma por vontade própria, criou perfil de produtor ou pagou — evita patrocinar checkout abandonado. A configuração Stellar do produtor não depende do KYC; o KYC libera apenas o recebimento, pelo cadastro da wallet `bw_...` na BlindPay. O destinatário de uma transferência precisa ter conta ativa (D-04); quem nunca comprou ativa a sua entrando na plataforma. Risco aceito no MVP: login espontâneo não prova usuário real, e bots também travam reserva. |
| **D-24** | **Signer da plataforma: o mesmo modelo em todos os ambientes**                                                                                                                                                                                                  | Uma conta Stellar do Access assina e patrocina, como no ADR-010. Em produção, a secret vem das variáveis de ambiente da plataforma de hospedagem, nunca de arquivo versionado. Liberar production continua exigindo a etapa explícita de habilitação de Pubnet/USDC.                                                                                                                                                                                                                                                                                                                                                      |
| **D-25** | **Caatinga para build, deploy e versionamento dos contratos**                                                                                                                                                                                                   | Ferramenta da comunidade brasileira sobre o Stellar CLI: registra ID e hash do WASM por rede em `caatinga.artifacts.json`, versionado no git, e faz upgrade mantendo o endereço. Substitui o workflow de deploy próprio. O client do Caatinga não é usado no backend: ele é de assinante único, e a transferência exige duas assinaturas (D-05). Linha `^3.x`; troca de major é decisão explícita.                                                                                                                                                                                                                        |

### Trilho financeiro

| #        | Decisão                                                                                                     | Por quê                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **D-08** | **BlindPay** como provedor de pagamento                                                                     | O comprador não é customer e não passa por KYC na BlindPay. No Access, confirma o email por OTP para recuperar sua wallet e ingresso. Stellar é suportada em payin e payout com USDC. Testnet gratuita. Tem MCP. Os US$ 399 são mínimo contra taxa gerada, não custo fixo.                                                                                                                                                                                                                       |
| **D-09** | **Cada produtor é um customer próprio dentro da instância do Access**, com KYC e blockchain wallet próprios | Não é escolha: é a regra anti-_nesting_ da BlindPay. O Access não pode receber em nome de terceiros.                                                                                                                                                                                                                                                                                                                                                                                             |
| **D-10** | **Wallet externa (`bw_...`), não managed wallet**                                                           | Managed wallets da BlindPay não suportam Stellar — só EVM e Solana. A wallet Privy do produtor entra como blockchain wallet externa.                                                                                                                                                                                                                                                                                                                                                             |
| **D-11** | **CCTP e cross-chain ficam fora do MVP**                                                                    | Entram depois da validação.                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **D-12** | **Não há escrow nem retenção no MVP**                                                                       | Consequência aceita de D-09: o payin entrega direto na wallet do produtor. Cancelamento de evento e reembolso ficam cobertos por relacionamento e contrato — viável porque os produtores do piloto são conhecidos pessoalmente.                                                                                                                                                                                                                                                                  |
| **D-13** | **Taxa do Access via partner fee nativa da BlindPay**                                                       | `POST /partner-fees` cria a configuração (`pf_...`); a quote referencia `partner_fee_id`. Percentual em basis points (teto 10%) e/ou fixo, separados para payin e payout. Sem cálculo nem movimentação nossa.                                                                                                                                                                                                                                                                                    |
| **D-26** | **O preço mínimo do ingresso cobre o mínimo do Pix**                                                        | A BlindPay aceita de US$ 10 a US$ 10.000 por payin, pelo câmbio do momento (medido em 05/10/2026). Todo tipo de ingresso custa ao menos `TICKET_MIN_PRICE_CENTS` (R$ 60, folga para o dólar até ~R$ 6) e o pedido tem teto `PURCHASE_MAX_TOTAL_CENTS` (R$ 40 mil). Se o câmbio sair da folga, a quote recusa e o comprador vê "Valor mínimo". Solução provisória até haver outra.                                                                                                                |
| **D-27** | **O produtor vê as taxas em detalhe; o comprador vê o preço e a "Taxa de serviço"**                         | Ao definir o preço de um ingresso, o produtor vê a taxa do Access, a do pagamento, o câmbio e quanto recebe. O comprador vê só o preço do ingresso e uma linha "Taxa de serviço". A tela do produtor entra na SPEC do painel do produtor.                                                                                                                                                                                                                                                        |
| **D-28** | **A wallet do usuário assina no navegador**                                                                 | O servidor monta a transação, que a conta do Access patrocina e paga; o app pede ao usuário a assinatura do hash com o `signRawHash` da Privy e devolve só a assinatura; o servidor confere, junta a da conta patrocinadora e submete. O servidor nunca pede assinatura em nome do usuário. A Privy recusa no servidor o JWT do usuário (`authorization_context.user_jwts`, 04 e 05/10/2026), e a wallet criada pelo servidor já é a embedded wallet do usuário no SDK web. A custódia não muda. |

### Camada de aplicação

| #        | Decisão                                                                                                                                                                   | Por quê                                                                                                                                                                                                                                                                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **D-14** | **Outbox mantido.** Seis eventos de domínio: `producer.kyc_approved`, `payment.confirmed`, `ticket.issued`, `ticket.transferred`, `checkin.registered`, `event.cancelled` | Evento escrito na mesma transação do estado. É a melhor razão valor/complexidade do projeto: sem ele, dinheiro entra e o ingresso não é emitido.                                                                                                                                                                                                           |
| **D-15** | **Três workers:** `OutboxRelay`, `MintTicketWorker`, `NotifyWorker`                                                                                                       | Os outros seis do desenho original morreram junto com o que os justificava — sem escrow não há `EscrowMonitor`, sem release on-chain não há `PayoutRecovery`, sem CQRS não há `TicketRead` nem `FinanceDashboard`. DLQ vira alerta do BullMQ, não worker.                                                                                                  |
| **D-16** | **Sem cache e sem CQRS.** Redis só para o BullMQ                                                                                                                          | Postgres com índice resolve 25 a 500 pessoas com folga. CQRS dobra os modelos por domínio num sistema financeiro, e invalidação errada vira saldo errado na tela. Pôr cache num query específico depois é reversível; CQRS não. **Mata o ADR-003.**                                                                                                        |
| **D-17** | **Realtime só por SSE, numa tela** — o comprador esperando o ingresso depois de pagar                                                                                     | É o único momento em que alguém encara a tela esperando. SSE é mão única, HTTP puro, reconecta sozinho, sem handshake nem rooms. Dashboard do produtor usa polling. WebSocket só se pagaria com várias telas bidirecionais ao vivo.                                                                                                                        |
| **D-18** | **Observabilidade fora do escopo por enquanto**                                                                                                                           | Volta quando houver o que correlacionar.                                                                                                                                                                                                                                                                                                                   |
| **D-19** | **Fase 1: check-in online. Fase 2: capacidade offline**                                                                                                                   | Piloto de 25 a 50 pessoas com wifi funciona online. Service worker, IndexedDB, snapshot assinado, sincronização e resolução de conflito ficam para a fase 2.                                                                                                                                                                                               |
| **D-20** | **Identidade simples: `User` com `ProducerProfile` opcional 1:1**                                                                                                         | Cada conta produtora possui um único administrador no MVP. Não existem `Organization`, `Membership`, convite de equipe nem conta separada de staff. Comprador e produtor podem ser a mesma pessoa.                                                                                                                                                         |
| **D-21** | **Comprador confirma email por OTP antes do Pix; guest account fica fora do MVP**                                                                                         | “Sem cadastro” significa sem senha, perfil ou KYC. OTP garante recuperação da wallet e do ingresso em outro dispositivo.                                                                                                                                                                                                                                   |
| **D-22** | **Uma wallet Stellar user-owned por `User` no MVP**                                                                                                                       | Cada pessoa possui conta e wallet próprias. Se o mesmo usuário comprar e produzir, reutiliza sua wallet; tornar-se produtor não cria outra. Usuários diferentes nunca compartilham wallet. O `privyUserId` continua sendo a identidade canônica.                                                                                                           |
| **D-29** | **O web tem duas camadas: o site público, com a vitrine de eventos, e o sistema do produtor**                                                                             | Sem vitrine, o evento só vende pelo link que o produtor divulga. O site é aberto (Início, Explorar, evento, checkout, Para produtores, Meus ingressos, Conta); o sistema do produtor só aparece com login e perfil de produtor. A mesma conta (D-20) passa de uma camada à outra pelo menu da conta. SPEC-015 e SPEC-016.                                  |
| **D-30** | **Capa do evento no Cloudflare R2; cidade da base do IBGE; categoria de uma lista fixa**                                                                                  | A vitrine depende de imagem e de filtros confiáveis. O R2 é compatível com S3 e não cobra saída; o navegador envia a capa direto por URL assinada, e a API só confere e grava a chave. A cidade vem do código do IBGE, não do endereço em texto livre, e a categoria é um enum: filtros e contagens não dependem de texto digitado.                        |
| **D-31** | **Ambientes e branches: `staging` publica no staging; `main` é da produção**                                                                                              | Decisão do Matheus em 22/12/2026. O staging usa Testnet, sandbox e instâncias de teste em tudo, com contas próprias. Implementações e documentação entram pela `staging`; a `main` recebe a `staging` quando a produção existir. Production segue fechada até a etapa explícita de Pubnet/USDC (SPEC-013).                                                 |
| **D-32** | **Railway hospeda o staging; `APP_ENV` diz o ambiente do Access**                                                                                                         | Site, API, workers, Postgres e Redis numa plataforma só, com uma imagem por app (ADR-007). `NODE_ENV` continua técnica: o staging roda com ela em `production` e exige webhook, capas e e-mail, mas só opera na Testnet (SPEC-013 §5).                                                                                                                     |
| **D-33** | **Cada ingresso tem um titular, informado antes do pagamento**                                                                                                            | Quem compra 3 ingressos não usa os 3, e a entrada precisa de um nome para conferir com o documento. Nome, sobrenome e e-mail sempre; CPF só quando o produtor pede no evento. Titular é quem usa: o ingresso continua na carteira de quem comprou (D-04), e nada do titular vai à rede nem à BlindPay. Trocar o titular é grátis até a entrada (SPEC-019). |

---

## 4. Fluxos

### 4.1 Onboarding do produtor

1. Produtor confirma o email por OTP, materializa seu `User` e cria a wallet Privy Stellar
2. Criar seu `ProducerProfile` 1:1
3. Configuração inicial da conta (D-23): ativar a conta Stellar, se o login ainda não a ativou, e
   criar as trustlines de USDB (ativo da BlindPay na Testnet) e de USDC — na Pubnet as duas
   coincidem em USDC —, com reservas (~2 XLM por produtor na Testnet) e taxa patrocinadas pela
   conta do Access; development usa o signer local do ADR-010
4. Criar o customer na BlindPay (`POST /v1/instances/{instance_id}/customers`) com `tos_id`, `type`,
   `kyc_type`, `email` e dados pessoais/endereço
5. KYC aprovado → registrar a blockchain wallet dele (`bw_...`) apontando para o endereço Stellar;
   só a partir daqui ele pode receber
6. Produtor pronto para criar eventos
7. Cadastrar a conta bancária de saque

### 4.2 Compra do ingresso

1. Comprador escolhe o ingresso e informa email
2. Comprador confirma o OTP do Privy — sem senha, perfil ou KYC — e, com os ingressos já reservados,
   informa o titular de cada um (D-33)
3. `User` e wallet Privy Stellar são criados ou reutilizados idempotentemente — sem ativar a conta
   na rede (D-23)
4. Criar payin quote apontando para o `blockchain_wallet_id` **do produtor** — a quote trava
   câmbio, taxas e destino por **5 minutos**
5. Criar o payin dentro dessa janela; devolve o `pix_code`
6. Comprador paga pelo app do banco — **sem KYC na BlindPay**
7. Webhook `payin.complete` → valida assinatura → verifica idempotência
8. Ingresso mintado na wallet do comprador, com gas pelo Relayer
   O passo 7 não depende do dinheiro ter chegado.

Com o pagamento confirmado, a conta Stellar do comprador é ativada com reserva patrocinada, se ainda
não estiver ativa (D-23). A ordem entre ativação e mint é definida na SPEC de compra, junto com a
confirmação de que o mint exige ou não a conta ativa.

**Quem paga a taxa:** o comprador (`cover_fees: true`), decidido em 03/10/2026. Ele vê uma única
linha "Taxa de serviço"; o Access guarda a composição (taxa da BlindPay, partner fee e câmbio) a
partir da quote. O comprador não informa CPF para pagar: a quote Pix é criada sem `payer_rules`
(SPEC-005). O CPF do titular, quando o produtor pede, é da entrada, não do pagamento (D-33).

### 4.3 Saque

O saldo já está na wallet do produtor. O saque é um payout da BlindPay: USDC da wallet dele → Pix
na chave CPF dele. O produtor assina no navegador, a conta do Access paga a taxa da rede e a BlindPay envia a
transação ao criar o payout (SPEC-011).

### 4.4 Credenciamento

**Fase 1 (MVP):** check-in online. O produtor autenticado escaneia o QR Code, e a API valida e
registra o check-in.

**Fase 2 (após validação, D-19):** snapshot assinado baixado antes do evento, validação local por
HMAC no PWA, fila de sincronização local e registro on-chain do check-in em lote quando houver rede.

---

## 5. O que já se sabe da BlindPay

**Quem tem KYC:** o _customer_ — quem **recebe** a stablecoin. O _sender_ (quem paga o Pix) não é
entidade modelada na API. A prova está no campo `cover_fees`, que trata customer e sender como
partes distintas.

**Chains e tokens:** payin e payout suportam Stellar com **USDC** (USDT não existe na Stellar).
Managed wallets **não** suportam Stellar. Testnet: Stellar Testnet com **USDB**, a stablecoin de
teste deles. Não há endpoint que liste as chains — a tabela da doc é a fonte de verdade.

**Ambiente de desenvolvimento:** todo payin completa automaticamente ~30 segundos após a criação.
Dá para exercitar o fluxo inteiro sem custo.

**Payin quote expira em 5 minutos** e, uma vez criado, o payin **não pode ser cancelado** — se
ninguém pagar, fica `processing` até a BlindPay limpar.

**Limites e taxa do Pix** (medidos em 05/10/2026 na instância de desenvolvimento): de **US$ 10 a
US$ 10.000 por payin**, convertidos pelo câmbio do momento; fora da faixa, a quote responde `400`
com o valor em dólar e a faixa ("The amount in USD is $2.1. It should be between $10 and $10000").
Taxa de **0,1% + US$ 0,10** por payin. A documentação não publica tabela e a de produção pode ser
outra, por isso as taxas vêm sempre da quote.

**Regra anti-nesting:** _"você não pode usar sua conta, wallet ou conta virtual para processar,
facilitar ou movimentar pagamentos em nome de qualquer parte cuja identidade não seja visível para
a BlindPay."_ Penalidade: atraso, congelamento, reversão ou encerramento da conta. A descrição de
**Nature of Business** no onboarding precisa ser detalhada e explícita sobre o modelo de
marketplace.

---

## 6. Dívidas conscientes

Duas, e as duas têm a mesma causa: sem retenção de valor, o Access não tem lastro para desfazer
nada. Funcionam no piloto porque os produtores são conhecidos pessoalmente. **Nenhuma das duas
escala**, e as duas precisam de solução antes da abertura ao mercado.

**Reembolso.** Se o comprador exerce o direito de arrependimento, o dinheiro já é do produtor e a
devolução depende dele. As regras concretas de reembolso ainda serão definidas com apoio jurídico,
incluindo a interação com D-04 (ingresso transferido não reembolsa).

**Cancelamento de evento.** Coberto por relacionamento e contrato, não por mecanismo financeiro.

## 7. Notas de implementação

Não são decisões nem pendências — são coisas que mordem se ninguém souber delas de antemão.

- **`Symbol` não comporta UUID.** As SPECs passam `purchase_id`, `ticket_id` e `event_id` como
  `Symbol`, mas são UUID no Prisma. `Symbol` aceita no máximo 32 caracteres e só `a-zA-Z0-9_`;
  UUID tem 36 com hífens. Não compila. Usar `BytesN<16>`.
- **Payin criado não pode ser cancelado.** Se o comprador não paga, fica `processing` até a
  BlindPay limpar. Por isso a reserva de estoque dura enquanto o payin puder ser pago: nunca existe
  Pix pagável sem ingresso garantido (SPEC-005 §8). O prazo da limpeza ainda não está documentado.
- **Quote expira em 5 minutos.** O checkout reserva e cota num passo e gera o Pix em outro (SPEC-005
  v1.5): a revisão mostra o total, e o Pix cota de novo se a quote venceu, sem cobrar valor diferente
  do exibido.
- **O mínimo do Pix é em dólar.** US$ 10 por payin, no câmbio do momento: o preço mínimo do
  ingresso (D-26) cobre com folga, e o câmbio fora da folga cai na tela "Valor mínimo".
- **Receita chega no dia 1º do mês seguinte.** Partner fees acumulam pelo mês calendário, já
  líquidas da fatura da BlindPay. É fluxo de caixa, não produto.
- **Arquivamento de dado na Stellar.** Ingresso vendido muito antes do evento pode sair do
  armazenamento ativo. Não quebra — desde o Protocolo 23 a restauração é automática na invocação.
- **Privy enfraquece um pouco a narrativa de SCF.** Wallet Privy é conta Stellar, então o argumento
  se sustenta; mas Privy é provedor multichain, não primitivo da Stellar. Trade-off consciente em
  favor da velocidade.

---

## 8. Documentação superada

| Documento                                           | Situação                                                                                     |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `ADR-008` — contratos Soroban próprios sobre SEP-50 | **Morto.** A premissa ("não há implementação auditada") era falsa.                           |
| `SPEC-006` — contratos                              | Reescrever: `EscrowContract` sai, `TicketContract` vira extensão da OZ.                      |
| `SPEC-007` — mint worker                            | Reescrever: sai Treasury própria, sai criação de wallet do caminho crítico.                  |
| `SPEC-010` / `SPEC-011` — finanças e saque          | Reescritas na SPEC-011 v1.0: não há escrow nem liberação; o saldo já é do produtor.          |
| `ADR-003` — CQRS em Tickets e Finance               | **Morto.** Ver D-16.                                                                         |
| `SPEC-008` — ticket read (CQRS)                     | Reescrever sem read side; leitura direta do Postgres.                                        |
| `SPEC-009` — credenciamento                         | Reescrita para a fase 1, só online (v2.0). O offline vem numa SPEC própria, na fase 2.       |
| `SPEC-012` — dashboard                              | Reduzir: polling em vez de WebSocket.                                                        |
| `SPEC-013` — pipeline                               | Reescrita como staging e deploy (D-31, D-32). O pipeline de qualidade vem numa SPEC própria. |
| `RN-005`, `RN-009`                                  | Reescritas no `product-vision.md` v0.3.                                                      |

`ADR-001` (Stellar sobre EVM), `ADR-002` (Outbox), `ADR-004` (BlindPay), `ADR-005` (RLS),
`ADR-006` (BullMQ), `ADR-007` (Railway) e `ADR-009` (identidade e produtor) seguem válidos.

Os documentos superados foram movidos para [docs/_archive/](../_archive/README.md).

---

## 9. Questões de arquitetura em aberto

Precisam de decisão antes de implementar os blocos afetados. Até lá, nenhuma implementação deve
escolher uma resposta por conta própria.

Nenhuma questão em aberto no momento.

## 10. Questões resolvidas

| #        | Data       | Resolução                                                                                                                                                                                                                                                                |
| -------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Q-01** | 02/10/2026 | Resolvida por D-24: signers da plataforma seguem o modelo do ADR-010 em todos os ambientes, com a secret nas variáveis de ambiente da plataforma de hospedagem em produção.                                                                                              |
| **Q-02** | 02/10/2026 | Resolvida por D-23: a conta Stellar é ativada no login espontâneo, na criação do perfil de produtor ou, se a entrada foi pelo checkout, após o pagamento confirmado. O bootstrap da SPEC-002 passa a receber a origem do login quando a SPEC de compra for escrita.      |
| **Q-03** | 29/09/2026 | Resolvida por D-20 a D-22 e pelo ADR-009: email + OTP antes do Pix, sem guest account; cada pessoa possui seu próprio `User` e wallet; se a mesma pessoa comprar e produzir, reutiliza essa wallet; produtor como perfil 1:1, sem `Organization` ou `Membership` no MVP. |
