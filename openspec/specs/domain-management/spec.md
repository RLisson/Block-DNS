# domain-management Specification

## Purpose

Gerencia o cadastro de domínios bloqueados que alimentam a zona RPZ, garantindo que cada domínio exista uma única vez e que inserções individuais e em lote sejam eficientes e seguras sob concorrência.

## Requirements

### Requirement: Unicidade de domínio garantida pelo banco
O sistema SHALL garantir que nenhum domínio normalizado seja armazenado mais de uma vez, mesmo sob requisições concorrentes. A verificação de duplicidade MUST ser atômica com a inserção (não pode haver janela entre checar e inserir).

#### Scenario: Inserções concorrentes do mesmo domínio
- **WHEN** duas requisições adicionam `example.com` ao mesmo tempo
- **THEN** exatamente um registro de `example.com` é armazenado
- **AND** a outra requisição recebe a resposta de domínio duplicado, nunca um erro 500

### Requirement: Inserção individual de domínio
O sistema SHALL aceitar `POST /domains` com `{ url }`, normalizar a URL (minúsculas, sem espaços, sem esquema `http(s)://`, sem caminho) e armazená-la se for válida e inédita.

#### Scenario: Domínio novo
- **WHEN** o usuário envia `{ "url": "https://Example.com/path" }` e `example.com` não existe
- **THEN** o sistema responde 201 com o registro criado contendo `url = "example.com"`

#### Scenario: Domínio duplicado
- **WHEN** o usuário envia uma URL cuja forma normalizada já existe
- **THEN** o sistema responde 409 com `success: false` e a mensagem `Domínio já existe`
- **AND** nenhum registro é criado ou alterado

#### Scenario: URL inválida
- **WHEN** o usuário envia uma URL que não pode ser interpretada como domínio
- **THEN** o sistema responde 400 com a mensagem `URL inválida`

#### Scenario: URL ausente
- **WHEN** o corpo da requisição não contém `url`
- **THEN** o sistema responde 400 com a mensagem `URL é obrigatória`

### Requirement: Inserção de domínios em lote
O sistema SHALL aceitar `POST /domains/batch` com `{ urls: string[] }` e processar o lote inteiro em uma única operação no banco, retornando o resultado por item. O lote MUST ser limitado a 10.000 URLs por requisição.

#### Scenario: Lote misto
- **WHEN** o usuário envia `["a.com", "b.com", "existente.com", "inválido url"]` e `existente.com` já está cadastrado
- **THEN** o sistema responde 200 com `added` contendo os registros de `a.com` e `b.com`
- **AND** `duplicates` contendo `existente.com`
- **AND** `invalid` contendo `inválido url`

#### Scenario: Duplicatas dentro do próprio lote
- **WHEN** o lote contém `Example.com` e `example.com`
- **THEN** apenas um registro `example.com` é criado
- **AND** a segunda ocorrência é reportada em `duplicates`

#### Scenario: Entradas vazias
- **WHEN** o lote contém strings vazias ou só com espaços
- **THEN** essas entradas são ignoradas e não aparecem em nenhuma lista do resultado

#### Scenario: Lote vazio ou ausente
- **WHEN** `urls` está ausente, não é um array ou não contém nenhuma entrada não vazia
- **THEN** o sistema responde 400

#### Scenario: Lote acima do limite
- **WHEN** `urls` contém mais de 10.000 itens
- **THEN** o sistema responde 413 sem inserir nenhum domínio

### Requirement: Edição de domínio respeita unicidade
O sistema SHALL rejeitar edições (`PUT /domains/:id` e `PUT /domains`) cuja nova URL normalizada já pertença a outro registro, respondendo 409, sem alterar dados.

#### Scenario: Edição para domínio já existente
- **WHEN** o usuário altera o domínio de id 1 para uma URL já cadastrada no id 2
- **THEN** o sistema responde 409 com a mensagem `Domínio já existe`
- **AND** o registro de id 1 permanece inalterado

#### Scenario: Edição válida
- **WHEN** o usuário altera o domínio de id 1 para uma URL inédita e válida
- **THEN** o sistema responde 200 com o registro atualizado

### Requirement: Adição em lote pela interface usa uma única requisição
A interface de adição de múltiplos domínios SHALL enviar todos os domínios em uma única requisição ao endpoint de lote e exibir quantos foram adicionados e quais falharam (duplicados ou inválidos).

#### Scenario: Adição de 500 domínios pela interface
- **WHEN** o usuário cola 500 domínios e confirma a adição
- **THEN** a interface faz exatamente uma requisição de criação ao backend
- **AND** exibe os domínios adicionados e a lista dos que falharam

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
