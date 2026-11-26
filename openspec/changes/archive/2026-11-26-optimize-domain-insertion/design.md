## Context

- `domains.url` já é `TEXT NOT NULL UNIQUE` → Postgres mantém um índice B-tree único (`domains_url_key`). Busca por igualdade é O(log n); com 1 milhão de linhas a árvore tem ~3–4 níveis, ou seja, custo praticamente constante.
- `init-db.sql` cria também `idx_domains_url`, um segundo B-tree idêntico ao da constraint.
- Fluxo atual de escrita: `DomainService.create` → `DomainModel.exists` (SELECT) → `DomainModel.create` (INSERT). O front faz um `POST /domains` por URL, sequencialmente.
- Ver proposal.md (Why) para a motivação.

```
ANTES (lote de N)                       DEPOIS (lote de N)
front ──POST──▶ SELECT + INSERT  ×N     front ──POST /batch──▶ 1× INSERT … unnest … ON CONFLICT
      ◀──201──                                ◀──200 {added, duplicates, invalid}──
custo: N round-trips HTTP + 2N queries  custo: 1 round-trip + 1 query (N × O(log n) dentro do banco)
```

## Goals / Non-Goals

**Goals:**
- Uma query por inserção individual; uma query por lote.
- Eliminar a condição de corrida check-then-insert.
- Respostas HTTP corretas (409) para duplicidade.

**Non-Goals:**
- Alcançar O(1) teórico via estrutura em memória ou hash index (ver Decisão 4).
- Regerar/enviar a zona RPZ automaticamente após inserção (continua via `GET /domains/rpz`).
- Otimizar a busca `ILIKE '%termo%'` da listagem (escopo separado; exigiria `pg_trgm`).

## Decisions

### 1. `ON CONFLICT (url) DO NOTHING` em vez de SELECT prévio
Inserção individual:
```sql
INSERT INTO domains (url) VALUES ($1)
ON CONFLICT (url) DO NOTHING
RETURNING *;
```
Zero linhas retornadas ⇒ duplicado ⇒ 409. A constraint UNIQUE faz a checagem atomicamente dentro do mesmo acesso ao índice que o INSERT já faria.
- *Alternativa*: manter SELECT + capturar `23505` no INSERT. Rejeitada: continua com 2 queries; `ON CONFLICT` é mais limpo e não aborta transações.

### 2. Lote com `unnest` em uma única query
```sql
INSERT INTO domains (url)
SELECT DISTINCT u FROM unnest($1::text[]) AS t(u)
ON CONFLICT (url) DO NOTHING
RETURNING *;
```
O serviço normaliza e valida tudo em memória (O(N) com um `Set` para deduplicar o próprio lote), envia apenas as válidas e únicas, e calcula `duplicates` = válidas enviadas − retornadas (+ repetições internas do lote).
- *Alternativa*: múltiplos `VALUES ($1),($2),…`. Rejeitada: limite de 65.535 parâmetros e SQL dinâmico; `unnest` usa um único parâmetro array.
- *Alternativa*: `COPY` para tabela temporária. Rejeitada: complexidade desnecessária para lotes ≤ 10.000.

### 3. Edição: capturar violação `23505`
`UPDATE domains SET url = $1 WHERE id = $2 RETURNING *` sem SELECT prévio; erro com `code === '23505'` é mapeado para 409. Bônus: corrige o bug atual em que "editar" para a mesma URL (só mudando capitalização) era rejeitado como duplicado do próprio registro — agora o UPDATE para o mesmo valor simplesmente funciona.

### 4. Não adotar hash index, Map em memória ou Redis
| Opção | Custo lookup | Garante unicidade? | Problema |
|---|---|---|---|
| B-tree UNIQUE (atual) | O(log n) ≈ 3–4 páginas | Sim | — |
| Hash index Postgres | O(1) médio | **Não** (hash não suporta UNIQUE) | Precisaria `EXCLUDE USING hash`, ganho imperceptível |
| `Map`/`Set` em memória no Node | O(1) | Só num processo | Dessincroniza com o banco, perde-se no restart, quebra com 2+ instâncias |
| Redis | O(1) + rede | Não transacional com PG | Nova infraestrutura e segunda fonte de verdade |

O custo dominante era rede/round-trips, não o índice. Fica registrado como decisão consciente.

### 5. Erros tipados no serviço
Introduzir uma classe `DomainError` com `status` (400/409/413) para que o controller mapeie para o código HTTP certo em vez de responder 500 para tudo.

### 5b. Migração: garantir índice único em bancos existentes
Descoberto na implementação: o banco local foi criado antes de `UNIQUE`/`NOT NULL` existirem em `init-db.sql` — `CREATE TABLE IF NOT EXISTS` não altera tabelas existentes, então `domains` só tem `domains_pkey` e a checagem de duplicidade era de fato um *seq scan* O(n). `ON CONFLICT (url)` exige um índice único, então `init-db.sql` passa a incluir:
```sql
ALTER TABLE domains ALTER COLUMN url SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS domains_url_key ON domains (url);
```
Ambos idempotentes. Se houver duplicatas, o `CREATE UNIQUE INDEX` falha de forma explícita (sem apagar dados) e as duplicatas devem ser resolvidas manualmente. Usa-se índice único em vez de `ADD CONSTRAINT` porque este não tem `IF NOT EXISTS`, e blocos `DO $$` quebrariam o split por `;\n` de `initDatabase.ts`.

### 6. Remover `idx_domains_url`
`DROP INDEX IF EXISTS idx_domains_url;` em `init-db.sql` (idempotente). Reduz custo de escrita e espaço; nenhuma query perde desempenho porque `domains_url_key` cobre igualdade em `url`.

### 7. Rota `/batch` registrada antes de `/:id`
Em `domainRoutes.ts`, `router.post("/batch", …)` — embora `/:id` seja só GET/PUT/DELETE, manter rotas estáticas antes das parametrizadas evita conflitos futuros.

## Risks / Trade-offs

- [Mudança de status 500 → 409 em duplicidade] → O front atual já trata 409 (`domainService.ts`); outros clientes que dependiam de 500 são improváveis.
- [Lote grande trava requisição] → Limite de 10.000 itens (413) e o `express.json` deve aceitar o payload (limite padrão de 100kb; aumentado para 5mb — 10.000 × 253 caracteres ≈ 2,6mb).
- [`RETURNING` com `ON CONFLICT DO NOTHING` não retorna linhas existentes] → Intencional: duplicados são calculados pela diferença no serviço.
- [Atomicidade do lote] → O lote é uma única instrução, portanto atômico: ou insere todos os válidos/únicos ou nenhum (em caso de erro inesperado).

## Migration Plan

1. Deploy do backend com o novo endpoint (`POST /domains` continua existindo — compatível com front antigo).
2. Rodar `npm run init-db` (ou `psql -f init-db.sql`) para remover `idx_domains_url`.
3. Deploy do front usando `/domains/batch`.
4. Rollback: reverter front para o loop (backend continua aceitando `POST /domains`); recriar índice não é necessário.
