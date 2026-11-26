## Context

- A inserção em lote (`DomainService.createMany`) já normaliza, valida e deduplica as URLs em memória e insere tudo em uma query com `unnest`. A remoção em lote segue o mesmo formato, com resposta e limites equivalentes.
- `domains.url` tem índice único (`domains_url_key`), então `url = ANY($1)` faz buscas indexadas.
- No front, `AddDomains` usa o componente `MultipleDomains` (textarea, um domínio por linha) e chama `saveRpz()` depois de gravar.
- Requisitos: ver `specs/domain-management/spec.md`.

```
front RemoveDomains ──POST /domains/batch-delete {urls}──▶ DomainService.deleteMany
                                                            │ prepareBatch(urls) → valid / invalid
                                                            ▼
                                              DELETE FROM domains WHERE url = ANY($1::text[]) RETURNING *
                    ◀──200 {removed, notFound, invalid}────
        removed.length > 0 ? saveRpz() : —
```

## Goals / Non-Goals

**Goals:**
- Uma requisição e uma query por lote, com resultado por item.
- Reaproveitar a preparação de lote da inserção para que as duas operações normalizem as URLs da mesma forma.

**Non-Goals:**
- Seleção por checkbox na listagem (View Domains).
- Remoção de subdomínios ou por curinga (`*.example.com`): a remoção é por correspondência exata da URL normalizada.
- Lixeira/desfazer ou histórico de remoções.

## Decisions

### 1. `POST /domains/batch-delete` em vez de `DELETE /domains/batch` com corpo
O corpo em `DELETE` é permitido pelo HTTP, mas sem semântica definida: alguns proxies, gateways e clientes HTTP o descartam. Um `POST` para uma rota de ação é explícito e funciona em qualquer infraestrutura.
- *Alternativa*: `DELETE /domains?urls=a,b,c`. Rejeitada: 10.000 URLs estouram o limite de tamanho de URL.

### 2. Query única com `= ANY`
```sql
DELETE FROM domains WHERE url = ANY($1::text[]) RETURNING *;
```
Uma única instrução é atômica por natureza, então não precisa de transação explícita. `notFound` é calculado no serviço como as URLs válidas enviadas menos as URLs retornadas.

### 3. Extrair `prepareBatch(urls)` no serviço
O laço de `createMany` (checar se é array, aplicar o limite, ignorar vazias, normalizar, validar, deduplicar) vira um helper privado que retorna `{ unique, invalid, repeated, original }`:
- `createMany` reporta `repeated` em `duplicates`, como hoje.
- `deleteMany` descarta `repeated`, porque o domínio é removido uma vez só (ver spec "Entradas repetidas no lote").
- `original` (normalizado → forma enviada) permite reportar `notFound` como o usuário digitou.

O comportamento de `createMany` não muda; os testes da change anterior servem de regressão.

### 4. Página própria `/remove-domains` em vez de um modo dentro de Add Domains
Remover é destrutivo. Uma página separada, com título e botão de remoção distintos, evita que o usuário remova domínios achando que está adicionando. A página reutiliza `MultipleDomains` e o estilo de `AddDomains`.

### 5. Confirmação com `window.confirm`
Segue o padrão do projeto, que usa `alert()` para feedback, sem trazer um componente de diálogo novo. A mensagem informa a quantidade de domínios a remover.

### 6. Regerar a RPZ só quando algo foi removido
Se `removed` estiver vazio, a zona não mudou, e regerar só faria um SCP desnecessário para o servidor DNS.

## Risks / Trade-offs

- [Remoção acidental em massa] → Confirmação com a contagem; os domínios não removidos permanecem na tela. Não há desfazer (fora do escopo).
- [Refatorar `createMany` pode quebrar a inserção] → Repetir os cenários de inserção em lote da change anterior depois da extração.
- [`window.confirm` é rudimentar] → Aceitável para uma ferramenta administrativa interna; pode virar um modal depois sem mudar a spec.
