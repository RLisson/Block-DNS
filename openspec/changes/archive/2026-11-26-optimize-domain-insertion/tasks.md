## 1. Banco de dados

- [x] 1.1 Em `backend/init-db.sql`, remover `CREATE INDEX IF NOT EXISTS idx_domains_url` e adicionar `DROP INDEX IF EXISTS idx_domains_url;`
- [x] 1.1b Em `backend/init-db.sql`, adicionar migração idempotente para bancos existentes: `ALTER TABLE domains ALTER COLUMN url SET NOT NULL;` e `CREATE UNIQUE INDEX IF NOT EXISTS domains_url_key ON domains (url);`
- [x] 1.2 Rodar o script de init em ambiente local e confirmar via `\d domains` que só resta `domains_url_key`

## 2. Model

- [x] 2.1 Alterar `DomainModel.create` para `INSERT ... ON CONFLICT (url) DO NOTHING RETURNING *`, retornando `null` quando houver conflito
- [x] 2.2 Adicionar `DomainModel.createMany(urls: string[])` usando `INSERT INTO domains (url) SELECT DISTINCT u FROM unnest($1::text[]) AS t(u) ON CONFLICT (url) DO NOTHING RETURNING *`
- [x] 2.3 Garantir que `update` e `updateByUrl` propagam o erro do Postgres (código `23505`) sem SELECT prévio

## 3. Service

- [x] 3.1 Criar classe `DomainError` com `status` HTTP (400, 409, 413) em `backend/src/types/` ou junto ao serviço
- [x] 3.2 Refatorar `DomainService.create` para remover `exists` e lançar `DomainError(409, 'Domínio já existe')` quando o model retornar `null`
- [x] 3.3 Implementar `DomainService.createMany(urls)`: ignorar vazias, normalizar, validar, deduplicar com `Set`, chamar `createMany`, montar `{ added, duplicates, invalid }`; lançar 400 para lote vazio e 413 para > 10.000 itens
- [x] 3.4 Refatorar `update` e `updateByUrl` para remover `exists` e converter `23505` em `DomainError(409, 'Domínio já existe')`

## 4. Controller e rotas

- [x] 4.1 Mapear `DomainError.status` para o código HTTP nas respostas de erro de `createDomain`, `updateDomain` e `updateByUrl` (demais erros continuam 500)
- [x] 4.2 Adicionar `DomainController.createDomainsBatch` respondendo 200 com `{ success: true, data: { added, duplicates, invalid } }`
- [x] 4.3 Registrar `router.post("/batch", DomainController.createDomainsBatch)` em `domainRoutes.ts` antes das rotas com `:id`
- [x] 4.4 Em `app.ts`, ajustar `express.json({ limit: '5mb' })` para suportar lotes grandes

## 5. Front-end

- [x] 5.1 Reescrever `domainService.createDomain` em `front/src/services/domainService.ts` para uma única chamada `POST /domains/batch`, mapeando a resposta para `{ added, failed }` (`failed = duplicates + invalid`)
- [x] 5.2 Verificar que `AddDomains.tsx` continua funcionando com o mesmo contrato (lista de falhas volta para o campo, RPZ é salvo)

## 6. Verificação

- [x] 6.1 Testar `POST /domains`: novo (201), duplicado (409), inválido (400), ausente (400)
- [x] 6.2 Testar `POST /domains/batch` com lote misto, duplicatas internas (`Example.com` + `example.com`), entradas vazias, lote vazio (400) e > 10.000 itens (413)
- [x] 6.3 Testar concorrência: disparar duas requisições simultâneas com o mesmo domínio e confirmar 1 registro + 1 resposta 409
- [x] 6.4 Testar edição para URL de outro registro (409) e para URL inédita (200)
- [x] 6.5 Adicionar ~1.000 domínios pela interface e confirmar no DevTools que houve uma única requisição de criação
- [x] 6.6 Rodar `npm run build` no backend e no front sem erros de tipo
