# SPEC-013 — Staging e deploy

> **Status:** aprovada em 22/12/2026; 13A implementada (PR #44); 13B em andamento
>
> **Versão:** 2.0 (substitui a SPEC-013 de pipeline, da arquitetura original)
>
> **Atualizada em:** 22/12/2026
>
> **Depende de:** SPEC-001 (fundação e configuração), SPEC-003 a SPEC-008 (fluxos que o staging
> valida), SPEC-014 e SPEC-015 (app web), [`ADR-007`](../03-adrs/ADR-007-railway-deploy.md) e
> [`ADR-010`](../03-adrs/ADR-010-stellar-development-signer.md).

## 1. Objetivo

Colocar a primeira versão do Access num endereço público de testes:

1. site, API, workers, Postgres e Redis no Railway, no ambiente **staging**;
2. todo merge na branch `staging` publica sozinho, depois do CI verde;
3. só Testnet, sandbox e instâncias de teste: nenhum dinheiro real;
4. a validação real da SPEC-015 §11 feita ali, no computador e no celular.

Production não é aberta por esta SPEC. Ela continua fechada até a etapa explícita de Pubnet/USDC
(D-24).

## 2. Fontes

- Código e configuração atuais: `packages/config/src/env.schema.ts`, `.env.example`,
  `docker/postgres/init/`, `.github/workflows/ci.yml`.
- Documentação do Railway, lida em 22/12/2026:
  [deploy pelo GitHub](https://docs.railway.com/deployments/github-autodeploys),
  [comando antes do deploy](https://docs.railway.com/deployments/pre-deploy-command),
  [health check](https://docs.railway.com/deployments/healthchecks),
  [variáveis](https://docs.railway.com/variables),
  [rede privada](https://docs.railway.com/networking/private-networking/library-configuration),
  [limites de rede](https://docs.railway.com/networking/public-networking/specs-and-limits),
  [Infrastructure as Code](https://docs.railway.com/infrastructure-as-code) e
  [controle de custo](https://docs.railway.com/pricing/cost-control).
- Orientações do Matheus em 22/12/2026 (§3, T1 a T6).

## 3. Decisões desta SPEC (22/12/2026)

### Definidas pelo Matheus

| #   | Decisão                                                                                                                                             |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | O merge na branch de desenvolvimento publica no staging. A `main` é da produção.                                                                    |
| T2  | O staging usa Testnet, sandbox e instâncias de teste em tudo, com uma segunda instância de testes na BlindPay.                                      |
| T3  | Sem domínio próprio por enquanto: valem os endereços do Railway.                                                                                    |
| T4  | Os arquivos de segredos ficam **fora do repositório**. O Matheus gera e preenche os valores; o Claude não os lê.                                    |
| T5  | O Claude configura as plataformas pelo navegador. O Matheus cria as contas, faz os logins, gera as chaves e cola os arquivos.                       |
| T6  | O pipeline de qualidade completo (segurança, unitários, integração, usabilidade) é a etapa seguinte, em SPEC própria. Aqui fica o CI que já existe. |

### Propostas nesta SPEC e aprovadas em 22/12/2026

| #   | Decisão                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T7  | **Uma branch só, `staging`**, faz o papel de desenvolvimento e staging. Cada serviço do Railway segue uma única branch, e duas branches para o mesmo ambiente dariam um merge a mais por entrega. Ela vira a branch padrão do GitHub: PRs e documentação vão para `staging`; a `main` recebe `staging` por PR quando a produção existir.                                                                                                                                                   |
| T8  | **Tudo no Railway**, região US East (Virgínia), a mais próxima do Brasil entre as disponíveis. Confirma o ADR-007 para o staging.                                                                                                                                                                                                                                                                                                                                                          |
| T9  | **Um `Dockerfile` por app.** A imagem é testada aqui e no CI antes de subir, e a mesma receita serve à produção. O CI passa a construir as três imagens também nos PRs, sem publicá-las: quem publica é o Railway.                                                                                                                                                                                                                                                                         |
| T10 | **`APP_ENV`** diz em que ambiente o Access roda, separada de `NODE_ENV`, que continua técnica (§5).                                                                                                                                                                                                                                                                                                                                                                                        |
| T11 | **Configuração do Railway pelo painel**, registrada no runbook. O `railway.json` não é aceito em serviços novos e deixa de ser lido em 01/01/2027; o substituto (`.railway/railway.ts`) pede dependência e CLI novas, e fica para o pipeline de qualidade.                                                                                                                                                                                                                                 |
| T12 | **Contas só do staging:** app na Privy, instância na BlindPay, conta patrocinadora e contrato na Stellar, bucket no R2 e chave no Resend. Duas execuções assinando com a mesma conta Stellar disputam o número de sequência e derrubam a transação uma da outra.                                                                                                                                                                                                                           |
| T13 | **Link aberto, fora dos buscadores:** o site responde `X-Robots-Tag: noindex` no staging. Sem senha, que atrapalharia o celular, o webhook e o retorno da BlindPay.                                                                                                                                                                                                                                                                                                                        |
| T14 | **Custo:** plano Hobby (US$ 5 por mês, com US$ 5 de uso incluídos), alerta por e-mail em US$ 10 e teto em US$ 20. No teto, o Railway desliga tudo, o que é aceitável no staging. Cada serviço fica limitado a 1 vCPU e 1 GB. A Cloudflare não tem teto para o R2, só aviso: ele dispara em US$ 1. O Railway apresenta o Hobby como plano para projetos pessoais e o Pro (US$ 20) para equipes; os termos lidos em 22/12/2026 não proíbem o uso por empresa. A produção já nasceria no Pro. |
| T15 | **Postgres 18 em todo lugar** (Matheus, 23/12/2026): é a versão que o modelo do Railway entrega. Desenvolvimento, testes e CI passam a usá-la, para o staging rodar no que foi testado.                                                                                                                                                                                                                                                                                                    |

## 4. Entregas

| Parte | Conteúdo                                                                                                                                                              | Quem                                 |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| 13A   | Código: `APP_ENV`, imagens, roles do banco com senha própria, arquivos de segredos, `noindex`, build no CI e runbook. Um PR.                                          | Claude; o Matheus revisa             |
| 13B   | Plataformas: branch `staging`, Railway, Privy, BlindPay, Stellar, R2 e Resend; primeiro deploy com saúde verde.                                                       | Claude pelo navegador, com o Matheus |
| 13C   | Validação real da SPEC-015 §11 no staging. Fecha os smokes pendentes da SPEC-003 (3C), da SPEC-005 (ponta a ponta), da SPEC-008 (e-mail) e da SPEC-014 (compra real). | Os dois                              |

Ordem: 13A → 13B → 13C. A 13A entra depois do PR #43 (capa na página pública).

## 5. `APP_ENV`

Valores: `development`, `test`, `staging` e `production`. Sem ela, vale o `NODE_ENV`, e os `.env`
atuais seguem funcionando. `NODE_ENV=production` sem `APP_ENV` é produção, que continua fechada.

| Regra                                     | development | test     | staging    | production                      |
| ----------------------------------------- | ----------- | -------- | ---------- | ------------------------------- |
| `NODE_ENV` exigido                        | development | test     | production | production                      |
| Chave da conta patrocinadora              | exigida     | exigida  | exigida    | recusada (fechada até a Pubnet) |
| Rede Stellar                              | testnet     | testnet  | testnet    | testnet até a etapa da Pubnet   |
| Webhook da BlindPay e a URL de banco dele | opcional    | exigidos | exigidos   | exigidos                        |
| `API_CORS_ORIGINS`                        | opcional    | exigida  | exigida    | exigida                         |
| Capas (R2)                                | opcional    | opcional | exigidas   | exigidas                        |
| E-mail (Resend)                           | opcional    | opcional | exigido    | exigido                         |
| Origens e `APP_PUBLIC_URL` em `https`     | não         | não      | exigido    | exigido                         |

As regras saem de `NODE_ENV` em `env.schema.ts` e em `stellar.module.ts` e passam para `APP_ENV`. O
comportamento de development, test e production não muda, exceto pelo `https` em production. O
ADR-010 ganha o staging: a chave da Testnet pode vir das variáveis da plataforma, como a D-24 já
prevê para a produção.

## 6. Serviços no Railway

| Serviço    | Origem                    | Público | Porta | Saúde                                     | Antes do deploy                          |
| ---------- | ------------------------- | ------- | ----- | ----------------------------------------- | ---------------------------------------- |
| `web`      | `apps/web/Dockerfile`     | sim     | 3000  | TCP (`/` só ganha página na SPEC-016 16C) | —                                        |
| `api`      | `apps/api/Dockerfile`     | sim     | 3001  | `GET /api/health/ready`                   | roles do banco e `prisma migrate deploy` |
| `workers`  | `apps/workers/Dockerfile` | não     | —     | o processo encerra se não iniciar         | —                                        |
| `Postgres` | modelo do Railway         | não     | 5432  | do modelo                                 | —                                        |
| `Redis`    | modelo do Railway         | não     | 6379  | do modelo                                 | —                                        |

- **Deploy:** `web`, `api` e `workers` seguem a branch `staging` com "Wait for CI" ligado. CI
  vermelho não publica.
- **Reinício:** sempre, nos três. O padrão desiste depois de 10 tentativas, e uma queda longa do
  banco deixaria a API parada.
- **Rede:** banco e Redis só pela rede privada, sem acesso público.
- **Imagens:** Node 22 em várias etapas; no resultado, só dependências de produção e o código
  compilado, com usuário sem privilégios e sem `.env`. A API leva também o Prisma CLI e as migrations.
  As variáveis `NEXT_PUBLIC_*` entram na construção do `web`: mudar uma delas exige novo deploy.
- **Migrations:** rodam uma vez, no serviço `api`. Os outros serviços podem subir antes, então toda
  migration precisa funcionar com a versão anterior do código. Se falhar, o deploy não segue e a
  versão antiga continua no ar.
- **Espera do ingresso (SSE):** o Railway encerra a requisição após 15 minutos. O batimento atual, de
  15 segundos, mantém a conexão até lá, e o app reconecta.

### Roles do banco

Hoje as roles nascem num script do Docker, com senhas fixas de desenvolvimento. No staging, um script
idempotente roda antes das migrations, como dono do banco:

- cria ou atualiza as mesmas roles, sem superusuário e sem `BYPASSRLS`;
- lê usuário e senha das próprias URLs (`DATABASE_URL`, `DATABASE_URL_BLINDPAY_WEBHOOK`,
  `DATABASE_URL_WORKER`), para a senha existir num lugar só;
- falha se a senha for uma das de desenvolvimento e nunca escreve senha no log.

O script do Docker continua valendo no ambiente local e nos testes.

## 7. Segredos

**O repositório é público.** Nenhum arquivo com segredo fica nele, nem ignorado pelo Git (T4).

1. `pnpm env:hosted create staging` cria `~/access-staging-secrets/`, com acesso só do dono, e três
   arquivos: `api.env`, `workers.env` e `web.env`. O comando se recusa a gravar dentro do repositório
   e a sobrescrever arquivo existente.
2. Ele já preenche o que não é segredo e gera, sem mostrar na tela, as senhas do banco, a chave do QR
   e a conta patrocinadora da Testnet. Da conta, mostra só o endereço público.
3. O Matheus preenche o que vem das plataformas (tabela abaixo).
4. `pnpm env:hosted check staging` valida cada arquivo com o mesmo esquema da aplicação e mostra
   **só os nomes** dos campos que faltam ou estão inválidos.
5. O Matheus cola cada arquivo no "RAW Editor" do serviço e sela os segredos. Variável selada não
   aparece mais no painel nem pela API do Railway.
6. Depois do primeiro deploy saudável, ele guarda os valores no gerenciador de senhas e apaga a pasta.

| Valor                                                                 | Arquivo                  | De onde vem                    |
| --------------------------------------------------------------------- | ------------------------ | ------------------------------ |
| Senhas do banco, chave do QR e conta patrocinadora                    | `api.env`, `workers.env` | gerados pelo comando           |
| Endereços do banco e do Redis                                         | `api.env`, `workers.env` | referências do próprio Railway |
| `PRIVY_APP_SECRET`, `PRIVY_JWT_VERIFICATION_KEY`                      | `api.env`                | painel da Privy                |
| `PRIVY_APP_ID` (público)                                              | `api.env`, `web.env`     | painel da Privy                |
| `BLINDPAY_API_KEY`, `BLINDPAY_INSTANCE_ID`, `BLINDPAY_WEBHOOK_SECRET` | `api.env`                | painel da BlindPay             |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`           | `api.env`                | painel da Cloudflare           |
| `RESEND_API_KEY`                                                      | `workers.env`            | painel do Resend               |

O Claude não abre esses arquivos nem as telas que exibem chaves: nesses momentos, o Matheus assume o
navegador.

## 8. Plataformas (13B)

| Plataforma | Configuração                                                                                                                                                                                                                                                               |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub     | Branch `staging` criada a partir da `main` e definida como padrão; acesso do app do Railway só a este repositório.                                                                                                                                                         |
| Railway    | Projeto `access`, ambiente `staging`, serviços do §6, alerta e teto de gasto (T14). O ambiente `production`, que o Railway cria sozinho, fica vazio.                                                                                                                       |
| Privy      | App do staging com o mesmo login por e-mail do desenvolvimento e o endereço do `web` nas origens permitidas.                                                                                                                                                               |
| BlindPay   | Segunda instância de testes; webhook em `https://<api>/api/webhooks/blindpay`; retorno dos termos para o endereço do `web`. A taxa do Access entra se o percentual já estiver definido; vazia, fica desligada.                                                             |
| Stellar    | Conta patrocinadora com XLM de teste; contrato próprio, publicado pelo Caatinga numa rede `staging` da configuração, com os mesmos dados da Testnet, para não sobrescrever o registro do contrato de desenvolvimento. O Matheus roda o comando, que lê a chave do arquivo. |
| Cloudflare | Bucket do staging com leitura pública por `r2.dev`; CORS liberando `PUT` com `Content-Type` a partir do `web`; token só de leitura e escrita nesse bucket.                                                                                                                 |
| Resend     | Chave do staging com o remetente de teste. Sem domínio, o e-mail só chega ao dono da conta: a compra da validação usa esse e-mail.                                                                                                                                         |

## 9. O que muda no repositório

```
apps/api/Dockerfile · apps/workers/Dockerfile · apps/web/Dockerfile · .dockerignore
apps/web/next.config.ts                 saída independente e noindex no staging
apps/api/src/common/stellar/            regra da chave por APP_ENV
packages/config/src/ e test/            APP_ENV e as regras do §5
packages/database/scripts/              roles do banco com senha própria
packages/contracts/caatinga.config.ts   rede "staging"
scripts/hosted-env.mjs                  env:hosted create | check
.github/workflows/ci.yml                imagens nos PRs, sem publicar
.env.example                            APP_ENV
docs/04-runbooks/RB-008-staging.md      montar, publicar, voltar versão, reinício da Testnet
```

Atualizados com a aprovação: a SPEC anterior foi para `docs/_archive/06-sdd/`; `MVP-REVISADO.md` (D-31
e D-32), ADR-007, ADR-010, `OVERVIEW.md`, SPEC-015 §11, `README.md` e `CLAUDE.md` §9.

## 10. Regras (critérios de aceite)

| Regra            | Critério                                                                                                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Produção fechada | `APP_ENV=production`, ou `NODE_ENV=production` sem `APP_ENV`, recusa a chave patrocinadora e não opera na Stellar                                                        |
| Só testes        | O staging recusa rede diferente da Testnet                                                                                                                               |
| Isolamento       | As roles do staging respeitam o RLS como hoje: sem superusuário e sem `BYPASSRLS`                                                                                        |
| Segredos         | Nenhum segredo em repositório, imagem, log ou saída de comando                                                                                                           |
| Deploy           | CI vermelho não publica; migration com falha não troca a versão no ar                                                                                                    |
| Sessão de teste  | `NEXT_PUBLIC_E2E_SESSION` ligada com `APP_ENV` definida como `staging` ou `production` faz a construção do `web` falhar; os testes ponta a ponta constroem sem `APP_ENV` |
| Buscadores       | Toda resposta do `web` no staging leva `X-Robots-Tag: noindex`                                                                                                           |

## 11. Testes

- **Unitários:** cada linha da tabela do §5; `APP_ENV` ausente; combinação inválida com `NODE_ENV`;
  `env:hosted` recusa pasta dentro do repositório, não sobrescreve e nunca imprime valor.
- **Integração (Postgres real):** script de roles em banco vazio, repetido e com senha trocada;
  privilégios finais das roles; senha de desenvolvimento recusada; migrations e testes de RLS depois
  dele.
- **Imagens:** as três são construídas no CI. Localmente, a API responde `ready`, os workers iniciam e
  o site abre, contra Postgres e Redis em contêiner; nenhum `.env` dentro da imagem.
- **No staging:** `ready` verde, webhook com assinatura inválida recusado, envio de capa pelo
  navegador, volta para a versão anterior e um commit com CI vermelho que não publica.

## 12. Riscos e limitações aceitas

- **Reinício da Testnet:** a rede de testes é apagada de tempos em tempos. Contas, contrato e
  ingressos somem e o staging precisa de conta e contrato novos. O passo a passo fica no runbook.
- **Cadastro aberto:** qualquer pessoa com o link cria conta e gasta XLM de teste da conta
  patrocinadora. Sem valor real; recarrega-se de graça.
- **Sem backup nem alta disponibilidade:** os dados do staging são descartáveis.
- **Volta de versão:** no Hobby, o Railway guarda a imagem anterior por 72 horas. Depois disso, voltar
  exige construir de novo a partir do commit.
- **Dados pessoais:** a validação usa dados fictícios. Documento e CPF reais não entram no staging.

## 13. Fora do escopo

- produção, Pubnet, USDC real e OpenZeppelin Relayer;
- domínio próprio e envio de e-mail para qualquer pessoa;
- pipeline de qualidade (T6): segurança, usabilidade, proteção de branches e configuração do Railway
  em código, na SPEC-017, escrita depois desta;
- observabilidade (D-18) e ambiente temporário por PR.

## 14. Definição de pronto

- [x] 13A: código do §9, testes do §11 que não dependem da hospedagem e CI verde (PR #44, 22/12/2026).
- [ ] 13B: os cinco serviços no ar, `ready` verde, contrato do staging publicado e nenhum segredo fora
      das plataformas e do gerenciador de senhas do Matheus.
- [ ] Um merge na `staging` publica sozinho; um CI vermelho não publica.
- [ ] Runbook do staging seguido do início ao fim, inclusive a volta de versão.
- [ ] 13C: validação real da SPEC-015 §11 feita no staging, no computador e no celular.
