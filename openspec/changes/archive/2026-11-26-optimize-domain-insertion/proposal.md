## Why

Adicionar domínios em lote é lento: o front-end faz uma requisição HTTP por domínio, em sequência, e cada requisição executa duas queries (`SELECT` para checar duplicidade + `INSERT`). A checagem de duplicidade em si já é O(log n) graças ao índice `UNIQUE` em `domains.url` — o gargalo real são os N round-trips e a query redundante. Além disso, o padrão "checar e depois inserir" tem condição de corrida: duas inserções simultâneas do mesmo domínio podem passar no `SELECT`, e a segunda falha com erro bruto do Postgres (500).

## What Changes

- Delegar a verificação de duplicidade ao próprio Postgres usando `INSERT ... ON CONFLICT (url) DO NOTHING`, eliminando o `SELECT` prévio (1 query em vez de 2, sem condição de corrida).
- Novo endpoint `POST /domains/batch` que recebe uma lista de URLs e insere todas em **uma única query** (`INSERT ... SELECT unnest($1::text[]) ON CONFLICT DO NOTHING RETURNING *`), retornando quais foram adicionados, quais já existiam e quais eram inválidos.
- Front-end (`domainService.createDomain`) passa a usar o endpoint em lote em vez do loop de requisições.
- `POST /domains` (individual) passa a responder **409 Conflict** para domínio duplicado (antes: 500).
- `PUT /domains/:id` e `PUT /domains` passam a tratar violação de unicidade (código `23505`) em vez de fazer `SELECT` prévio, respondendo 409.
- Remover o índice redundante `idx_domains_url` (duplica o índice criado pela constraint `UNIQUE`, custando escrita sem ganho de leitura).
- Remover duplicatas dentro do próprio lote enviado antes da inserção (após normalização).

## Capabilities

### New Capabilities
- `domain-management`: cadastro de domínios bloqueados — inserção individual e em lote, garantia de unicidade, normalização/validação e respostas de erro para duplicidade.

### Modified Capabilities
<!-- Nenhuma: openspec/specs/ ainda não possui specs. -->

## Impact

- **Backend**: `backend/src/models/domainModel.ts` (novos `createIfNotExists`, `createMany`; remoção do uso de `exists` nos fluxos de escrita), `backend/src/services/domainService.ts`, `backend/src/controllers/domainController.ts`, `backend/src/routes/domainRoutes.ts` (rota `/batch` antes de `/:id`).
- **Banco**: `backend/init-db.sql` — `DROP INDEX IF EXISTS idx_domains_url`. Nenhuma mudança de tabela; a constraint `UNIQUE` existente é a base da solução.
- **Front-end**: `front/src/services/domainService.ts` (substitui loop por chamada única), componente `MultipleDomains` mantém o mesmo contrato `{ added, failed }`.
- **API**: status de duplicidade muda de 500 para 409 — clientes que tratam a mensagem de erro textual continuam funcionando, mas o código HTTP muda.
- **Sem novas dependências**: nenhuma biblioteca de chave/valor (Redis, Map em memória) é necessária; o índice do Postgres já fornece a busca por chave.
