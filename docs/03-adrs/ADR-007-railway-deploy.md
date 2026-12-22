# ADR-007 — Railway como plataforma de deploy no MVP

**Status:** Aceito | **Data:** 25/06/2026 | **Autor:** Matheus Aguiar

## Contexto

Precisamos de plataforma para: múltiplos serviços (API, workers, cron, Postgres, Redis), blue-green deploy, health checks, graceful shutdown, custo controlado.

## Decisão

**Railway Pro plan** como plataforma principal no MVP.

## Justificativa

1. Menor overhead operacional — git push deploya, sem gerenciar Kubernetes
2. Suporta todos os serviços necessários com managed Postgres e Redis
3. Blue-green nativo, health checks a cada 10s, graceful shutdown com SIGTERM
4. Custo ~$83/mês no MVP vs complexidade de AWS ECS
5. HPA baseado em CPU suficiente para o volume projetado

## Consequências

- Teto natural de escala em centenas de req/s sustentados — migrar para AWS ECS/Fargate quando necessário
- Lock-in nas referências de serviço — abstrair via variáveis de ambiente
- Migração é projeto de infraestrutura, não de produto

## Atualização — 22/12/2026

Confirmado para o ambiente de staging (SPEC-013, D-32), com três ajustes:

- plano Hobby no staging, com alerta e teto de gasto; o Pro fica para a produção;
- configuração pelo painel e registrada no runbook: o `railway.json` não é aceito em serviços novos e
  deixa de ser lido em 01/01/2027;
- uma imagem por app, construída pelo Railway a partir do `Dockerfile` do repositório.
