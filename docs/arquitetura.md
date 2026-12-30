# Arquitetura

O backend segue a arquitetura hexagonal (portas e adaptadores). O domínio fica no centro e não conhece arquivo, banco, HTTP, PDF nem e-mail.

```
Api / Cli            montam tudo e traduzem entrada e saída
        │
Infrastructure       adaptadores: OFX/CSV, Postgres, memória, PDF, e-mail
        │
Application            casos de uso e portas (interfaces)
        │
Domain              entidades e regras puras
```

As dependências apontam para dentro: `Domain` não referencia nenhum pacote externo, e `Application` só conhece o `Domain`.

## Modos

A mesma api serve os dois modos lado a lado, e a diferença é só qual adaptador entra em cada porta na composição (`Composicao.cs`):

- **Conta:** login com o Google (`AcessoComGoogle` + `ProvedorGoogle`, fluxo de código, sessão em cookie `HttpOnly`), `RepositorioPostgres` e fechamento por e-mail para a conta quando o mês fica completo. Só liga com `ConnectionStrings:Banco` e `Google:*` configurados.
- **Demonstração:** `ResumirExtrato` com um `RepositorioEmMemoria` próprio, da requisição. Nada é gravado, mesmo com as contas ligadas.

### Uma conta não vê a outra

Toda linha do banco tem `UsuarioId`. Um middleware (`UsarContas`) lê a sessão, ou o token do atalho nas rotas dele, antes de qualquer serviço ser montado, e preenche o `UsuarioAtual` da requisição. O `BancoDoAdmin` tem um filtro global por esse usuário em toda consulta (inclusive `ExecuteUpdate` e `ExecuteDelete`) e marca o dono em toda linha nova, então os repositórios não repetem o filtro. Só `UsuariosPostgres` e a busca do token do atalho passam por cima do filtro, de propósito.

Os dados gravados antes das contas ficam com `UsuarioId` vazio e passam para o dono (`Admin:Email`) na primeira vez que ele entra com o Google. O Telegram é um chat só, o do dono: para as outras contas, `MensageiroDoDono` fica mudo.

## Conexão com o banco

Só na conta do dono. `SincronizarBanco` lê a porta `IConexaoComBanco` (`ConexaoPluggy`, Open Finance, só leitura) e grava pelos caminhos que os arquivos já usam: a conta como transações, o cartão como fatura aberta e depois como fatura. O mesmo lançamento vindo de um arquivo e da conexão é reconhecido pelo valor e pela data, em `LancamentoDoBanco`. Sem as chaves, nada muda, e os arquivos continuam funcionando com ela ligada ou não.

A api no plano gratuito dorme e não tem relógio próprio: o GitHub Actions (`avisos.yml`) chama a sincronização e os avisos várias vezes ao dia, e a api decide o que ainda falta.

## Front

O `web/` mostra o que a API devolve e não calcula o fechamento. Cada funcionalidade é um módulo em `src/modules/<nome>` com API pública em `index.ts`.
