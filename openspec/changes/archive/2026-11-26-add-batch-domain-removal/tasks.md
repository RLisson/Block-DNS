## 1. Backend

- [x] 1.1 Adicionar `DomainModel.deleteManyByUrl(urls: string[])` com `DELETE FROM domains WHERE url = ANY($1::text[]) RETURNING *` (retorna `[]` para lista vazia)
- [x] 1.2 Extrair de `DomainService.createMany` um helper privado `prepareBatch(urls)` que retorna `{ unique, invalid, repeated, original }`, incluindo as validações de array, limite de 10.000 (413) e lote vazio (400)
- [x] 1.3 Reescrever `createMany` sobre `prepareBatch`, mantendo a mesma resposta `{ added, duplicates, invalid }`
- [x] 1.4 Implementar `DomainService.deleteMany(urls)` retornando `{ removed, notFound, invalid }`, sem reportar repetições
- [x] 1.5 Adicionar `DomainController.deleteDomainsBatch` (200 em sucesso; status de `DomainError` em erro)
- [x] 1.6 Registrar `router.post("/batch-delete", DomainController.deleteDomainsBatch)` antes das rotas com `:id`

## 2. Front-end

- [x] 2.1 Adicionar `domainService.deleteDomains(urls)` em `front/src/services/domainService.ts`, retornando `{ removed, notFound, invalid }`; em erro de rede ou HTTP, lançar um erro com a mensagem do servidor
- [x] 2.2 Criar `front/src/pages/RemoveDomains.tsx` (+ `RemoveDomains.css`) reutilizando `MultipleDomains`: validar se há entradas, pedir confirmação com a contagem, enviar, mostrar o resumo, deixar não encontrados e inválidos na área de texto, chamar `saveRpz()` só se `removed.length > 0`
- [x] 2.3 Registrar a rota protegida `/remove-domains` em `App.tsx` e o link "Remove Domains" em `Header.tsx`

## 3. Verificação

- [x] 3.1 Testar `POST /domains/batch-delete`: lote misto, repetições (`Example.com` + `example.com`), entradas vazias, lote vazio ou ausente (400), mais de 10.000 itens (413), sem token (401)
- [x] 3.2 Repetir os cenários de `POST /domains/batch` (lote misto, duplicatas internas, vazio, 413) para confirmar que a extração de `prepareBatch` não mudou a inserção
- [x] 3.3 Rodar `npm run build` no backend e no front sem erros
- [x] 3.4 Pela interface: colar domínios cadastrados e não cadastrados, cancelar a confirmação (nada é removido), confirmar (resumo correto, não encontrados permanecem na área de texto, RPZ regerada uma vez)
