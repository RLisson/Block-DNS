## ADDED Requirements

### Requirement: Remoção de domínios em lote
O sistema SHALL aceitar `POST /domains/batch-delete` com `{ urls: string[] }`, normalizar cada URL com a mesma regra da inserção e remover todos os domínios correspondentes em uma única operação no banco, retornando o resultado por item. O lote MUST ser limitado a 10.000 URLs por requisição. A operação MUST ser atômica: ou todos os domínios encontrados são removidos, ou nenhum.

#### Scenario: Lote misto
- **WHEN** o usuário envia `["a.com", "https://B.com/x", "naoexiste.com", "inválido url"]` e `a.com` e `b.com` estão cadastrados
- **THEN** o sistema responde 200 com `removed` contendo os registros de `a.com` e `b.com`
- **AND** `notFound` contendo `naoexiste.com`
- **AND** `invalid` contendo `inválido url`
- **AND** `a.com` e `b.com` deixam de existir no cadastro

#### Scenario: Entradas repetidas no lote
- **WHEN** o lote contém `Example.com` e `example.com` e `example.com` está cadastrado
- **THEN** o registro `example.com` é removido uma vez e aparece uma única vez em `removed`
- **AND** a repetição não é reportada em `notFound`

#### Scenario: Entradas vazias
- **WHEN** o lote contém strings vazias ou só com espaços
- **THEN** essas entradas são ignoradas e não aparecem em nenhuma lista do resultado

#### Scenario: Lote vazio ou ausente
- **WHEN** `urls` está ausente, não é um array ou não contém nenhuma entrada não vazia
- **THEN** o sistema responde 400 sem remover nenhum domínio

#### Scenario: Lote acima do limite
- **WHEN** `urls` contém mais de 10.000 itens
- **THEN** o sistema responde 413 sem remover nenhum domínio

#### Scenario: Sem autenticação
- **WHEN** a requisição não traz um token válido
- **THEN** o sistema responde 401 sem remover nenhum domínio

### Requirement: Remoção em lote pela interface
A interface SHALL oferecer uma página de remoção em lote, acessível pelo cabeçalho, onde o usuário cola domínios (um por linha), confirma a remoção e vê o resultado. A interface MUST enviar todos os domínios em uma única requisição e MUST regerar a zona RPZ uma única vez após uma remoção com pelo menos um domínio removido.

#### Scenario: Confirmação antes de remover
- **WHEN** o usuário cola 3 domínios e clica em remover
- **THEN** a interface pede confirmação informando a quantidade de domínios a remover
- **AND** nada é removido se o usuário cancelar

#### Scenario: Remoção com itens não encontrados
- **WHEN** o usuário confirma a remoção de `a.com`, `b.com` e `naoexiste.com`, e só os dois primeiros estão cadastrados
- **THEN** a interface informa que 2 domínios foram removidos e lista `naoexiste.com` como não encontrado
- **AND** a área de texto passa a conter apenas os domínios não removidos (não encontrados e inválidos)
- **AND** a zona RPZ é regerada uma vez

#### Scenario: Nenhum domínio removido
- **WHEN** nenhum dos domínios enviados está cadastrado
- **THEN** a interface informa que nenhum domínio foi removido
- **AND** a zona RPZ não é regerada

#### Scenario: Área de texto vazia
- **WHEN** o usuário clica em remover sem ter colado nenhum domínio
- **THEN** a interface avisa que é preciso informar ao menos um domínio e não faz requisição
