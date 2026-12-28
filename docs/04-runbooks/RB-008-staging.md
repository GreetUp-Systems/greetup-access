# RB-008 — Staging

**Objetivo:** montar o staging, publicar, voltar versão, trocar segredo e recuperar de um reinício da
Testnet. As decisões estão na [SPEC-013](../06-sdd/SPEC-013-staging.md).

O staging usa só Testnet, sandbox e dados fictícios. **O repositório é público:** segredo nunca entra
nele, nem em print, issue ou PR.

---

## 1. Montar pela primeira vez

A ordem importa: cada passo usa algo do anterior. **[M]** é do Matheus (contas, logins, chaves);
o resto pode ser feito pelo Claude no navegador.

1. **[M]** Crie os arquivos de segredos, fora do repositório:

   ```bash
   pnpm env:hosted create staging
   ```

   O comando mostra o endereço público da conta patrocinadora e o que falta preencher.

2. **GitHub:** crie a branch `staging` a partir da `main` e defina-a como padrão.
3. **Railway:** antes de criar qualquer coisa, em "Usage" → "Set limits", defina o aviso em US$ 10, o
   teto em US$ 20 e o do assistente de IA em US$ 1. Crie o projeto `access` e o ambiente `staging`,
   vazio. Deixe "PR Environments" desligado: cada PR criaria um ambiente pago. Adicione três serviços
   vazios, `api`, `workers` e `web`, e os modelos `Postgres` e `Redis`, com esses nomes, porque os
   arquivos usam referências a eles.
4. **Railway, em cada serviço:** use a tabela da seção 2 e gere o endereço público de `web` e `api`.
5. **Stellar:** abasteça a conta patrocinadora com XLM de teste em
   `https://friendbot.stellar.org/?addr=<endereço público>` e publique o contrato (seção 6).
6. **Privy:** app do staging com login por e-mail e o endereço do `web` nas origens permitidas.
   **[M]** Gere o secret e copie a chave de verificação.
7. **BlindPay:** segunda instância, do tipo Development, e o webhook
   `https://<api>/api/webhooks/blindpay` só com `customer.new`, `customer.update`, `payin.new`,
   `payin.update`, `payin.complete`, `payout.new`, `payout.update` e `payout.complete`. **[M]** Gere a API key e copie o segredo do webhook.
8. **Cloudflare R2:** crie primeiro um aviso de orçamento de US$ 1 ("Notifications" → "Billing budget
   alert"): o R2 não tem teto que bloqueie gasto, e o aviso chega no dia seguinte. Depois, o bucket
   `access-staging-covers` com o endereço público `r2.dev` ligado e este CORS, com o endereço do `web`. **[M]** Gere um token de leitura e escrita só desse bucket.

   ```json
   [
     {
       "AllowedOrigins": ["https://<web>"],
       "AllowedMethods": ["PUT"],
       "AllowedHeaders": ["Content-Type"]
     }
   ]
   ```

9. **Resend:** **[M]** gere a chave do staging. Sem domínio, o e-mail só chega ao dono da conta.
10. **[M]** Preencha os arquivos e confira. A chave de verificação da Privy vai numa linha só, sem
    quebras. Se o arquivo mudou fora do seu editor, feche e abra de novo antes de salvar: uma janela
    antiga grava a versão velha por cima. A conferência mostra só nomes, nunca valores:

    ```bash
    pnpm env:hosted check staging
    ```

11. **[M]** No Railway, abra "Variables" → "RAW Editor" de cada serviço e cole o arquivo dele: `api.env`
    em `api`, `workers.env` em `workers` e `web.env` em `web`. Depois, sele os segredos (menu da
    variável → "Seal").
12. Conecte o repositório aos três serviços, na branch `staging`, e ligue "Wait for CI".
13. Confira o deploy (seção 3).
14. **[M]** Guarde os valores no gerenciador de senhas e apague a pasta dos segredos.

## 2. Configuração de cada serviço no Railway

| Campo                     | `api`                                                    | `workers`                  | `web`                  |
| ------------------------- | -------------------------------------------------------- | -------------------------- | ---------------------- |
| Branch                    | `staging`                                                | `staging`                  | `staging`              |
| Wait for CI               | ligado                                                   | ligado                     | ligado                 |
| Região                    | US East (Virgínia)                                       | US East (Virgínia)         | US East (Virgínia)     |
| Limites                   | 1 vCPU e 1 GB                                            | 1 vCPU e 1 GB              | 1 vCPU e 1 GB          |
| Builder → Dockerfile Path | `/apps/api/Dockerfile`                                   | `/apps/workers/Dockerfile` | `/apps/web/Dockerfile` |
| Comando antes do deploy   | `node node_modules/@access/database/scripts/release.mjs` | —                          | —                      |
| Limite do comando         | 300 segundos                                             | —                          | —                      |
| Health check              | HTTP `/api/health/ready`                                 | —                          | TCP                    |
| Reinício                  | sempre                                                   | sempre                     | sempre                 |
| Endereço público (porta)  | sim (3001)                                               | não                        | sim (3000)             |

`Postgres` (18) e `Redis` ficam só na rede privada: não ligue "Public Access". Limite os dois também a
1 vCPU e 1 GB: o padrão do Railway é o limite do plano, 8 vCPU e 8 GB por serviço.

## 3. Publicar e conferir

Todo merge na `staging` publica depois do CI verde. Para conferir:

```bash
curl -s https://<api>/api/health/ready
```

- resposta `ready`, com banco e Redis `up`;
- no log do `workers`, "Worker process is ready";
- no log do comando antes do deploy da `api`, "Database roles are ready." e as migrations;
- o `web` abre em `/producer` e responde `X-Robots-Tag: noindex, nofollow`. O `/` ainda não tem página.

## 4. Voltar para a versão anterior

1. No serviço, em "Deployments", escolha o último deploy bom e use "Rollback".
2. Se `api`, `workers` e `web` mudaram juntos, volte os três.
3. Reverta o commit na branch `staging`: o próximo merge publicaria o problema de novo.

O Railway guarda a imagem antiga por 72 horas no plano Hobby. Depois disso, reverta o commit e deixe
publicar. **Voltar a versão não desfaz migration:** por isso toda migration precisa funcionar com a
versão anterior do código.

## 5. Trocar um segredo

- **De uma plataforma** (Privy, BlindPay, R2, Resend): gere o novo, atualize a variável no serviço,
  publique e só então revogue o antigo.
- **Senha do banco:** troque a mesma senha nas URLs que a usam (`DATABASE_URL_WORKER` está em `api` e
  em `workers`) e publique a `api` primeiro: o comando antes do deploy aplica a senha nova. Até o
  `workers` publicar, ele fica sem banco.
- **`TICKET_QR_SECRET`:** trocar invalida todos os QR Codes já emitidos.
- **Conta patrocinadora:** ela é a dona do contrato. Trocar exige passar a propriedade do contrato ou
  publicar outro.

Variável selada não muda pelo RAW Editor: use a edição da própria variável.

## 6. Contrato do staging

Precisa do Stellar CLI, do Rust com o alvo `wasm32v1-none` e do Caatinga (já no projeto). A rede
`staging` do Caatinga é a própria Testnet, com outro nome, para não misturar com o contrato de
desenvolvimento.

1. **[M]** Registre a conta patrocinadora no Stellar CLI. O comando pede a chave no terminal; ela está
   em `STELLAR_SPONSOR_SECRET_KEY`, no `api.env`.

   ```bash
   stellar keys add access-staging --secret-key
   ```

2. Em `packages/contracts`, confira o ambiente, construa e publique:

   ```bash
   pnpm exec ctg doctor --network staging --source access-staging
   pnpm exec ctg build ticket
   pnpm exec ctg deploy ticket --network staging --source access-staging --no-generate
   ```

3. Coloque o endereço do contrato em `STELLAR_TICKET_CONTRACT_ID`, em `api.env` e `workers.env`.
4. Versione `caatinga.artifacts.json`, que só tem dados públicos.

## 7. A Testnet foi reiniciada

Sintoma: conta patrocinadora ou contrato inexistente, e toda ativação ou emissão falhando.

1. Abasteça de novo a mesma conta patrocinadora no Friendbot. O endereço não muda.
2. Publique o contrato outra vez (seção 6) e atualize `STELLAR_TICKET_CONTRACT_ID` em `api` e
   `workers`.
3. Os dados do banco apontam para contas e ingressos que não existem mais. Pare `api` e `workers`,
   recrie o `Postgres` e publique de novo: o comando antes do deploy refaz roles e tabelas. **Isso
   apaga todos os dados do staging; confirme antes.**

## 8. Diagnóstico

| Sintoma                                                | Causa provável                                                                                                                                        |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Invalid environment variables: X`                     | `X` vazia ou inválida. O log mostra só o nome. Rode `pnpm env:hosted check staging`.                                                                  |
| O comando antes do deploy cita senha com 32 caracteres | Alguma URL do banco ficou com senha curta ou de desenvolvimento.                                                                                      |
| Deploy em `WAITING` ou pulado                          | CI ainda rodando ou vermelho no commit.                                                                                                               |
| O navegador recusa chamar a API                        | `API_CORS_ORIGINS` não é o endereço atual do `web`.                                                                                                   |
| Capa não envia                                         | CORS do bucket sem o endereço do `web`.                                                                                                               |
| Pagamento não confirma                                 | Webhook da BlindPay com endereço ou segredo errado: veja as respostas 401 no painel dela.                                                             |
| Saque em "Não concluído"                               | O valor está com a BlindPay e não volta sozinho (SPEC-011). O log da API traz `failed at BlindPay as payout po_…`: envie esse código ao suporte dela. |
| Tudo fora do ar de repente                             | Teto de gasto atingido no Railway.                                                                                                                    |
| Entrada registrada no app e ausente na Stellar         | Fila atrasada ou `RecordCheckInJob` esgotado: consulte as pendentes, abaixo.                                                                          |

Entradas que ainda não chegaram à Stellar (SPEC-009 §7). A pessoa entrou do mesmo jeito; o que falta é o
registro na rede:

```sql
SELECT "ticket_id", "checked_in_at"
FROM "ticket_check_ins"
WHERE "chain_recorded_at" IS NULL
ORDER BY "checked_in_at";
```

Linhas de poucos minutos são a fila andando, uma transação por vez. As mais antigas têm um `RecordCheckInJob`
falho na fila `tickets`; depois de corrigir a causa, repetir o job é seguro, porque ele consulta o contrato
antes de enviar.
