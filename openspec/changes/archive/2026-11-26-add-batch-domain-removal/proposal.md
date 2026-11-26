## Why

Hoje só é possível remover domínios um a um, pelo ícone de lixeira em View Domains, o que exige buscar cada domínio e gera uma requisição + uma regeração da RPZ por remoção. Ordens de desbloqueio costumam chegar como listas de domínios; a remoção precisa ter o mesmo fluxo de "colar uma lista" que a adição em lote já tem.

## What Changes

- Novo endpoint `POST /domains/batch-delete` que recebe `{ urls: string[] }`, normaliza as URLs (mesma regra da inserção) e remove todas em **uma única query**, retornando quais foram removidos, quais não estavam cadastrados e quais eram inválidos.
- Mesmos limites do lote de inserção: até 10.000 URLs (413 acima disso), 400 para lote ausente/vazio.
- Nova página **Remove Domains** (`/remove-domains`) no front, com link no cabeçalho: área de texto para colar domínios (um por linha), confirmação antes de remover, resumo do resultado e regeração da RPZ após a remoção.
- Os domínios não encontrados ou inválidos permanecem na área de texto para revisão, como já acontece com as falhas na adição.
- A remoção individual existente (`DELETE /domains/:id`) não muda.

## Capabilities

### New Capabilities
<!-- Nenhuma -->

### Modified Capabilities
- `domain-management`: adiciona requisitos de remoção de domínios em lote (API e interface).

## Impact

- **Backend**: `backend/src/models/domainModel.ts` (novo `deleteManyByUrl`), `backend/src/services/domainService.ts` (novo `deleteMany`, extração da preparação de lote compartilhada com `createMany`), `backend/src/controllers/domainController.ts`, `backend/src/routes/domainRoutes.ts`.
- **Front-end**: nova página `front/src/pages/RemoveDomains.tsx` (+ CSS), rota em `App.tsx`, link em `Header.tsx`, novo método `deleteDomains` em `front/src/services/domainService.ts`. Reutiliza o componente `MultipleDomains`.
- **Banco**: nenhuma mudança; a remoção usa o índice único `domains_url_key`.
- **DNS**: a RPZ é regerada e enviada uma única vez por lote removido.
