# hds-finance

Projeto pessoal e de portfólio que transforma os extratos do Banco Inter (`.ofx` e `.csv`) num fechamento mensal: entradas, saídas, saldo, gastos por categoria, evolução de 12 meses e posição dos investimentos, num painel web e num PDF.

O banco não oferece API de leitura de extrato para pessoa física, então a entrada é o arquivo exportado pelo próprio usuário. A única exceção é a conta do dono, que pode ler o próprio banco pelo Open Finance (Pluggy Passport, gratuito só para a conta de quem contratou, e só leitura). Nada de raspar o site ou o app do banco, nem guardar senha ou token de conta bancária.

## Modos

A mesma api serve os dois, lado a lado. A diferença é só qual adaptador entra em cada porta.

| | Conta | Demonstração |
|---|---|---|
| Quem usa | quem entra com o Google | quem quer testar, sem conta |
| Rota no front | `/painel` (entrada em `/entrar`, com link no cabeçalho do site; `/admin` antigo redireciona) | `/testar` e `/dashboard` |
| Armazenamento | Postgres (Neon), cada conta vê só os próprios dados | nada: tudo em memória, durante a requisição |
| Entrada | "Incluir extrato" no painel (extratos, faturas do cartão em PDF, prints da fatura aberta e a posição e as negociações da B3 em Excel, vários de uma vez), a CLI, o atalho do iPhone (compra na hora, provisória), ou, só na conta do dono, a conexão com o banco (Pluggy) | upload |
| Saída | painel e PDF; e-mail só para o dono | painel, PDF e imagem para baixar ou compartilhar |

- **Conta:** liga só quando `ConnectionStrings:Banco` e `Google:ClientId`, `Google:ClientSecret` e `Google:EnderecoDeRetorno` estão configurados. O login é com o Google (fluxo de código, feito pela api), e do Google se guarda só nome, e-mail e foto. Estado e sessão são tokens assinados em cookies `HttpOnly`, e o servidor não guarda sessão. Cada extrato incluído soma ao histórico da conta; se o mês ficou completo, o fechamento sai por e-mail, só na conta do dono. A pessoa apaga transações, meses inteiros ou a conta com tudo dentro, e baixa os próprios dados em JSON. `Admin:Email` é o dono do projeto: na primeira entrada, ele herda os dados de antes das contas, e só ele usa o Telegram.
- **Demonstração:** o extrato é lido do stream, consolidado em memória e descartado no fim da requisição. A pessoa pode trocar categorias e ocultar transações: os ajustes vivem na memória da aba, e o front reenvia o arquivo com eles para a api refazer as contas. O servidor não guarda nada de quem usa, mesmo com as contas ligadas: o resumo da demo monta o próprio repositório em memória e nunca toca o banco. Só quando a pessoa clica em "Salvar na minha conta" e entra com o Google o arquivo vai para a conta, como um extrato incluído (os ajustes da demo não vão junto).

## Repositório

```
api/                          backend .NET
  src/
    HdsFinance.Domain/          entidades e regras puras
    HdsFinance.Application/        casos de uso e portas (interfaces)
    HdsFinance.Infrastructure/   adaptadores: OFX/CSV, Postgres, repositório em memória, PDF, e-mail
    HdsFinance.Api/              ASP.NET Core: rotas da demonstração e das contas
    HdsFinance.Cli/              importar e gerar relatório pelo terminal, na conta do dono
  tests/
    HdsFinance.Domain.Tests/
    HdsFinance.Application.Tests/
    HdsFinance.Infrastructure.Tests/
    HdsFinance.Api.Tests/          rotas com WebApplicationFactory
    samples/                       extratos fictícios
  HdsFinance.sln
web/                          front React
  docs/design.md              regras visuais
docs/
  arquitetura.md
  images/                     prints com dados fictícios para o README
.github/                      CI
CLAUDE.md                     este arquivo, único para o projeto inteiro
```

Cada lado tem as próprias dependências e comandos. Rode os comandos de dentro da pasta (`cd api`, `cd web`).

## Regras gerais

Valem para a api e para o web.

### TDD
- Escreva o teste antes da funcionalidade. O teste falha, o código o faz passar, depois refatore.
- Todo bug corrigido ganha um teste que reproduz o problema, para ele não voltar.
- Lógica (parsers, cálculos, categorização, agrupamento por mês, detecção de mês completo) fica em código puro testável, fora de rotas, componentes, CLI e acesso a banco.
- No .NET, cada projeto tem o seu projeto de testes espelhando as pastas: `Domain/FluxoDeCaixa.cs` → `Domain.Tests/FluxoDeCaixaTestes.cs`. No web, `arquivo.ts` → `arquivo.test.ts`.
- Parser de extrato se testa com arquivo de exemplo em `api/tests/samples/`, sempre com dados fictícios.

### Código
- Nunca duplique código. Se algo se repete, extraia para o módulo dono ou para a pasta compartilhada.
- Pastas e projetos em inglês, nos dois lados: na api `HdsFinance.Domain`, `HdsFinance.Application`, `HdsFinance.Infrastructure` e `HdsFinance.Domain.Tests`; no web `app`, `shared`, `modules/import`, `shared/format`. O resto em português: arquivos, classes, funções, variáveis, componentes, rotas, textos da interface e testes. Termos do .NET, do React e das bibliotecas continuam como são.
- Comentários só quando explicam algo que o código não mostra, em frases simples.
- Segredos só por variável de ambiente ou `dotnet user-secrets`. Toda configuração nova entra no `appsettings.example.json` ou no `.env.example` do lado dela, com valor fictício.

### Privacidade
Regra central do projeto: **o servidor só guarda dados financeiros de quem entrou com uma conta e escolheu guardar.** Quem só testa não deixa nada no servidor.
- Na demonstração não existe banco, arquivo temporário nem cache no servidor. Upload é lido direto do stream e o PDF é gerado em `byte[]`.
- A demonstração não envia e-mail nem guarda endereço de ninguém.
- Toda linha do banco tem `UsuarioId`, e o `BancoDoAdmin` filtra toda consulta pelo `UsuarioAtual` da requisição e marca o dono em toda linha nova. Repositório não repete o filtro e não usa `IgnoreQueryFilters`, exceto `UsuariosPostgres` (que também diz quais contas têm aparelho para avisar) e a busca do token do atalho. Toda mudança que grava dado novo testa que uma conta não vê a outra.
- O `UsuarioAtual` é preenchido no middleware `UsarContas`, antes de qualquer serviço ser montado: pela sessão, ou só pelo token nas rotas do atalho. Toda rota do `/admin` da api exige o cabeçalho `X-Hds-Admin`, que um site de fora não consegue mandar sem passar pelo CORS; as únicas fora disso são a ida e a volta do Google, que são navegações.
- A conta tem "Baixar meus dados" e "Apagar minha conta", que apaga tudo na hora. Dado novo guardado por conta entra nos dois.
- Logs nunca contêm valores, descrições de transações, nomes, e-mails, telefones ou trechos do arquivo. Erro de parser diz a linha, não o conteúdo.
- Nada de gravar corpo de requisição em middleware, APM ou ferramenta de observabilidade.
- A tela da demo avisa claramente que o servidor não guarda nada, com um modal e a página `/privacidade`. Os pontos ficam em `web/src/modules/privacy`: quem muda o tratamento dos dados muda o texto junto. O site não carrega nada de terceiros (a fonte é própria) e não usa cookie com quem testa.
- Upload tem limite de tamanho, e as rotas da demo têm limite de requisições por IP.

### Economia de tokens
- Durante o trabalho, rode só o teste afetado: `dotnet test tests/HdsFinance.Domain.Tests --nologo -v q` ou `npm test -- --reporter=dot arquivo`. A suíte inteira roda só no final.
- Não rode builds a cada passo, só antes do PR.
- Leia `web/docs/design.md` só quando a mudança for de interface.
- Não leia nem busque em `bin`, `obj`, `TestResults`, `node_modules`, `dist`, `coverage`, `*.db` e PDFs gerados.

### Problemas encontrados de passagem
- Se aparecer algo instável ou suspeito que não tem a ver com a mudança em andamento (teste intermitente, aviso estranho, bug em outra tela), não corrija nesse PR: anote em `pontos-instaveis-para-verificar-depois.md`, na raiz, com onde apareceu, o que se viu, a suspeita e o próximo passo.
- Se o problema tiver a ver com a mudança em andamento, ele é parte dela: corrija no mesmo PR e não anote.
- Quando um item desse arquivo for resolvido, apague o item na mesma correção.

### Git
- Commits convencionais, curtos e em português: `feat: lê extrato em ofx`, `fix: corrige sinal de estorno`, `test: cobre agrupamento por mês`.
- Nunca adicione co-autor nos commits nem assinatura nas descrições de PR.
- Um PR por funcionalidade ou pedido, sem misturar contextos. Abra o PR ao terminar.
- A descrição do PR é escrita para quem vai revisar: o problema, o que mudou e por quê, como foi testado e o que precisa de configuração. Sem falar com o leitor nem recados da conversa.
- Cada PR parte da `main` atualizada e aponta para a `main`.
- Mudança que precisa dos dois lados (api + tela) pode ir num PR só, desde que seja uma funcionalidade só.
- **Dados financeiros nunca entram no git.** Extratos reais, bancos SQLite, PDFs gerados, saldos, CPF, número de conta, e-mails, telefones, chaves e tokens ficam fora de commits, mensagens e PRs. O `.gitignore` cobre `*.ofx`, `*.csv`, `*.db`, `/extratos/` e `/relatorios/`, exceto `api/tests/samples/`. O repositório é público, e o que entra no histórico não sai mais.

## API (`api/`)

### Stack
- .NET 9, C# 13, ASP.NET Core (minimal APIs) com OpenAPI
- EF Core + Postgres (Npgsql, banco no Neon), só nas contas. Nos testes, SQLite em memória com o mesmo modelo
- QuestPDF, cliente HTTP do serviço de e-mail transacional
- xUnit, FluentAssertions, NSubstitute

### Comandos

```bash
cd api
dotnet build                                   # compila a solução
dotnet test --nologo -v q                      # todos os testes
dotnet run --project src/HdsFinance.Api        # sobe a API (contas só com ConnectionStrings:Banco e Google:*)
dotnet run --project src/HdsFinance.Cli -- importar caminho/extrato.ofx
dotnet run --project src/HdsFinance.Cli -- conferir caminho/fatura.pdf   # só confere a leitura, sem gravar
dotnet run --project src/HdsFinance.Cli -- conferir-banco               # compara a conexão do Pluggy com o histórico, sem gravar
dotnet run --project src/HdsFinance.Cli -- relatorio --mes 2026-10
dotnet run --project src/HdsFinance.Cli -- chaves-de-notificacao         # gera o par das notificações no celular
dotnet ef migrations add <Nome> -p src/HdsFinance.Infrastructure -s src/HdsFinance.Api -o Repositorios/Migracoes
dotnet format                                  # o CI falha se houver diferença
```

### Arquitetura hexagonal

O domínio fica no centro e não conhece arquivo, banco, HTTP, PDF nem e-mail. O mundo de fora fala com ele por portas, e cada tecnologia é um adaptador.

```
Domain          Transacao, Categoria, PosicaoDeInvestimento, ResumoMensal, regras de cálculo
Application        casos de uso (ImportarExtrato, ResumirExtrato, FecharMes, GerarRelatorio, ApagarDados, AcessoComGoogle, MinhaConta, RegistrarLancamentoRapido, RegistrarFaturaAberta, ImportarPosicao, CuidarDosObjetivos, PlanejarAporte, ExplicarAporte, SugerirAoImportar, TokensDoAtalho, NotificarAparelhos, AvisosDaConta, SincronizarBanco, ConferirBanco) e portas:
                 ILeitorDeExtrato, ILeitorDeFatura, ILeitorDePosicao, IRepositorioDeTransacoes, IRepositorioDePosicao, IRepositorioDeUsuarios, IProvedorDeIdentidade, IGeradorDeRelatorio, INotificador, INotificadorSemanal, ICanalDePush, IRepositorioDeAparelhos, IRegistroDeAvisos, IConexaoComBanco, IRepositorioDoBanco, IRepositorioDeObjetivos, IRepositorioDePreferencias, IFonteDeIndices, IFonteDeCotacoes, IPreviaDeLinks, IRepositorioDeAportes, IEnvioDeEmail, IAssinador, TimeProvider
Infrastructure   LeitorOfx, LeitorCsvInter, LeitorCsvPorBanco (Inter, Nubank, Banco do Brasil ou Santander), LeitorExtratoItauPdf, LeitorDeFaturas (PDF do Inter com PdfPig, CSV do Nubank), LeitorPosicaoB3 (Excel), RepositorioPostgres, RepositorioEmMemoria,
                 UsuariosPostgres, ProvedorGoogle, RelatorioQuestPdf, NotificadorEmail, CotacoesDaBrapi, ConexaoPluggy, CanalWebPush, AssinadorHmac
Api/Cli          só montam tudo e traduzem entrada e saída
```

Regras:
- As dependências apontam para dentro. `Domain` não referencia pacote externo, e `Domain` e `Application` não usam EF Core, ASP.NET, QuestPDF nem `HttpClient`.
- Toda dependência externa (banco, arquivo, e-mail, relógio) entra por uma porta, para os testes trocarem por um fake. Nunca use `DateTime.Now` direto: use `TimeProvider`, que é o `RelogioDeBrasilia`, porque o servidor roda em UTC.
- Casos de uso são testados com fakes das portas, sem banco, sem disco e sem rede.
- A composição fica em `Composicao.cs`: a demonstração monta `ResumirExtrato` com um `RepositorioEmMemoria` próprio, da requisição; as contas ligam `RepositorioPostgres` para os casos de uso delas.
- Rotas e CLI só traduzem: leem a entrada, chamam o caso de uso, devolvem o resultado. Sem regra de negócio neles.
- Entidades do EF Core, DTOs de JSON e formatos de arquivo ficam nos adaptadores. O domínio usa os próprios tipos.
- Erros esperados (arquivo inválido, mês sem dados, falha de envio) são resultados tipados, convertidos em resposta HTTP (`ProblemDetails`) num lugar só.
- Uma fonte nova (outro banco, outro formato) é um adaptador novo de `ILeitorDeExtrato`, sem mexer no domínio.
- `nullable` habilitado e avisos tratados como erro em todos os projetos. Convenções do C#: PascalCase para tipos e métodos, `_camelCase` para campos privados, interfaces com `I`.
- Dinheiro é sempre `decimal`. Datas com `DateOnly` quando não há hora. Prefira `record` para tipos imutáveis.
- Toda mudança de banco é uma migração nova. Nunca edite uma migração que já foi para a `main`.

### Regras do domínio
- Importar o mesmo extrato duas vezes não duplica transações: cada transação tem uma chave de deduplicação (id do OFX, ou data + valor + descrição normalizada).
- Entrada é valor positivo, saída é negativo. Transferências entre contas próprias e aplicações/resgates de investimento não contam como receita nem despesa.
- Resgate e aplicação no mesmo dia são troca de investimento: o aplicado e o resgatado do mês contam só a diferença de cada dia.
- O admin pode mudar a categoria de uma transação só (vence as regras) ou de todas as iguais, e ocultar uma transação: ela continua na lista (atrás de "Mostrar ocultas"), sai de todas as somas e só mexe no saldo da conta.
- Empréstimo recebido não é receita: fica fora das entradas, num campo próprio, e mexe só no saldo. É achado pela descrição, e a categoria escolhida pela pessoa ("Empréstimos" ou "Entrada") vence. A parcela paga é gasto, na categoria "Empréstimos".
- Compra no cartão (fatura em PDF, só na área admin) é gasto no dia da compra, e a parcela no mês em que é cobrada; estorno abate o gasto. O pagamento da fatura incluída não é gasto: a conciliação acha o pagamento na conta pelo valor e pela data. Fatura cujos números não fecham é recusada inteira. A senha do PDF nunca é guardada nem vai para log. O leitor conhece dois desenhos de fatura: o atual e o de 2024, sem resumo.
- As saídas do mês se dividem em na conta, no cartão (fatura ou print, com estornos) e a confirmar (aviso do atalho), e as três somam as saídas. Existe teste para isso.
- Os prints que a fatura fechada ainda não confirmou formam a fatura aberta do Inter na aba Cartões: sem total, marcada como "Aberta" em amarelo e com vencimento previsto (o mês seguinte ao da última fechada, mesmo que ela ainda não tenha vencido, avançando até passar da última compra).
- O resumo do mês fecha: saldo inicial + entradas − saídas + investimentos e transferências + empréstimos + compras no cartão + ocultas + outros bancos = saldo final. A parcela das compras no cartão devolve ao saldo o gasto que ainda não saiu da conta. Entradas e saídas são só receitas e despesas; aplicações, resgates e transferências entre contas próprias mexem no saldo, mas ficam num campo próprio. Existe teste para isso.
- O saldo vem do próprio extrato (saldo final informado no arquivo). Sem ele, o saldo do mês fica como não informado. Na visão geral da conta aparece o saldo de cada banco importado (e a soma, quando há mais de um), cada um partindo do saldo informado no último extrato daquele banco; sem ele, é a soma do que foi importado, e a tela diz qual dos dois é. O registro dos extratos guarda o banco.
- Outros bancos, nos dois modos e só na conta corrente: Banco do Brasil e Santander em CSV (o cabeçalho diz qual), Itaú em PDF (`LeitorExtratoItauPdf`, sem os lançamentos futuros). Como o Nubank, são históricos: entram nos gastos e nas entradas, mas saldo, cobertura e fechamento são só do Inter. CPF e CNPJ saem da descrição. No painel, o PDF do Itaú vai primeiro para a rota de faturas, que responde 422 com `extrato: true`, e o front o manda como extrato; extrato de outro banco nunca é o último do lote, porque não fecha mês.
- O CSV da conta do Nubank vale nos dois modos; a fatura do Nubank, só na área admin. No histórico do admin, o Nubank é histórico: entra nos gastos, mas saldo, cobertura e fechamento são só do Inter. Dinheiro passado entre os dois não é gasto nem receita (valor oposto, data próxima e um lado citando o outro banco). Documento, agência e conta de terceiros saem da descrição. O vencimento da fatura vem do nome do arquivo, e ela não tem total para conferir.
- A compra avisada pelo atalho do iPhone (`POST /admin/atalho/lancamentos`, só com o token do atalho, nunca com a sessão) é provisória: gasto no dia, sem mexer no saldo. Ela some, na leitura, quando o extrato ou a fatura trazem a mesma compra (mesmo valor, de 2 dias antes a 5 depois, nome parecido primeiro), e a categoria escolhida nela passa para a do banco. Ela não leva a etiqueta "Cartão" nem entra no filtro "Só no cartão", que são só do que veio de print ou de fatura. Quando um print mostra a mesma compra, o aviso passa a ser do print, com a data da fatura, e ganha a etiqueta. O relatório e o fechamento por e-mail saem sem provisórias. Existe um token por vez, guardado só pelo SHA-256; para trocar, revoga no painel e cria outro.
- Print da fatura aberta do Inter: o navegador lê a imagem (`lerImagem.ts`, tesseract.js servido pelo próprio site, baixado só ao escolher um print) e ela nunca vai para a api. A pessoa confere a prévia, e só o que ela confirma vai para `POST /admin/faturas/aberta`, como compra provisória (`FaturaAberta`). Prints rolados se juntam pelas compras em comum, e o que já existe (aviso do atalho, print anterior ou fatura) não entra de novo. Ao incluir a fatura fechada, as compras de print que ela não confirmou voltam como `sobras`, para a pessoa apagar ou manter.
- O mesmo token do atalho lê o resumo do widget (`GET /admin/atalho/resumo`: livre do mês, quanto dá para gastar hoje e dias que faltam) e pede o resumo semanal (`POST /admin/atalho/resumo-semanal`) e o aviso do dia (`POST /admin/atalho/resumo-diario`), que o GitHub Actions chama. O agendador dele atrasa horas, então `avisos.yml` tenta várias vezes ao dia, sempre depois de pedir a leitura do banco (`POST /admin/atalho/banco`), e a api decide pelo relógio de Brasília o que cabe. O painel não oferece mais o script do widget, mas a rota continua para quem já o instalou. O atalho pronto sai de um link do iCloud (`VITE_LINK_DO_ATALHO`), sem token nem endereço: o iPhone pergunta os dois ao adicionar, e a automação da Carteira a pessoa cria à mão.
- Notificações no celular (Web Push): cada conta ativa os próprios aparelhos em "Seu perfil". Avisam a compra do atalho que faz um grupo passar de 80% ou chegar ao limite, a manhã (das 7h às 19h: quanto do mês já foi usado, os dias que faltam, a conta confirmada que costuma cair hoje e o extrato com 3 dias ou mais), o dia (das 19h às 7h, e depois da meia-noite vale o dia que passou: as compras, comparadas com o que dava para gastar, e a conta confirmada que costuma cair no dia seguinte; sem compra, diz isso), a fatura fechada que vence em até 3 dias sem pagamento na conta (uma vez antes e outra no dia; a aberta fica de fora, porque o vencimento é só previsto), a semana que passou (junto do resumo semanal, para toda conta com aparelho, não só a do dono) o mês completo e, na conta do dono, a conexão com o banco que parou. A manhã e o dia saem uma vez por dia cada (`AvisosEnviados`), e só conta como enviado o que algum aparelho recebeu. Conta sem transação não recebe os dois. "Enviar um teste" diz se o aviso chega. Não há escolha por tipo: a pessoa ativa ou desativa o aparelho inteiro. O texto aparece na tela bloqueada: usa nomes de grupo e de conta recorrente, quantidades e porcentagens, nunca valores. A api só chama serviços de push conhecidos (Apple, Google, Mozilla e Microsoft), e o aviso que falha nunca derruba a compra ou o extrato. Sair da conta desativa o aparelho. O `web/public/avisos.js` só recebe avisos: não guarda páginas nem dados para uso sem internet. Liga com `Notificacoes:ChavePublica` e `Notificacoes:ChavePrivada`, geradas pela CLI (`chaves-de-notificacao`).
- Conexão com o banco (`SincronizarBanco`, só na conta do dono): liga com `Pluggy:ClientId`, `Pluggy:ClientSecret` e `Pluggy:ItemId`; sem elas, ou em outra conta, a tela não mostra nada. As chaves são do serviço, nunca do banco, e não vão para o banco de dados. Regras:
  - Os arquivos continuam valendo. A conexão traz só o que veio depois do último extrato (`Inicio`) e até o último dia inteiro, e o extrato incluído depois não repete o que ela trouxe (`LancamentoDoBanco`: mesmo valor, até 1 dia de diferença, cada um vale por um). O que já veio uma vez não volta, para a transação apagada continuar apagada.
  - Compra no cartão entra provisória, pelo mesmo caminho dos prints. Quando a fatura fecha e as linhas batem com o total, ela vira fatura de verdade; se não bate, continua provisória e a tela pede o PDF.
  - O valor dos investimentos só atualiza a posição da B3 quando os dois lados têm exatamente os mesmos ativos (`PosicaoNaB3.AtualizadaCom`).
  - Autorização vencida devolve listas vazias, então o adaptador confere a conexão antes de ler. CPF e CNPJ saem da descrição no adaptador.
  - O botão de atualizar fica em "Seu perfil"; a visão geral só mostra a conexão quando algo pede atenção.
  - A sincronização não manda o fechamento por e-mail: as compras do cartão ainda podem ser provisórias, e o relatório sai sem elas.
- CDI e IPCA vêm do SGS do Banco Central (público, sem chave), guardados em memória por 12 horas, e aparecem só no resumo semanal. Sem a fonte, o resumo sai sem eles.
- Assistente (Gemini, só nas contas): a IA traduz a pergunta em gasto, resumo, maiores ou conselho, e nos três primeiros o número sai das contas da api. No conselho, ela recebe só totais, nunca descrições, e devolve um texto e metas: a soma das metas e a sobra são calculadas na api, e a frase com valor em reais que não estava no pedido é descartada. Nada de conselho de investimento. A conversa vive na memória da tela, e o front manda as anteriores a cada pergunta (a api usa as 6 últimas). A folha não chama a IA ao abrir: a análise do mês só sai no botão. Pergunta sobre assinaturas devolve também a lista (nome, categoria e valor), tirada das contas.
- Posição da B3 (só nas contas): a B3 não oferece API para pessoa física, então a pessoa inclui o Excel de posição da Área do Investidor (`POST /admin/posicao`). Existe uma posição por conta: a nova troca a anterior, e um arquivo mais antigo é recusado. Guarda nome, código, classe, quantidade, valor e, na renda fixa, o código do título e o vencimento, nunca corretora nem número de conta. Aparece só em Investimentos ("Vale hoje") e fica fora de todas as somas do mês. O que a B3 traz sai do que o extrato mostra, para não contar duas vezes: a bolsa inteira, e a renda fixa pelo tipo (CDB, RDB, LCI, LCA, Tesouro), porque os nomes não batem. Ativo sem valor e aba desconhecida ficam de fora, e a tela avisa.
- Rendimento dos investimentos (`Rendimentos`, só nas contas): valor na posição da B3 menos o que custou, antes do imposto. Na bolsa, o preço médio sai do Excel de Negociação da mesma área da B3 (mesma rota `POST /admin/posicao`; o arquivo reenviado troca só o período dele), e só vale se a quantidade bater com a da posição. No CDB, RDB, LCI e LCA, é a aplicação do extrato na data de emissão do título, recusada quando o rendimento seria impossível; no Tesouro, a B3 já traz o aplicado. A pessoa pode informar o preço médio ou o total aplicado (`PUT /admin/posicao/custos`), que vence os arquivos. Sem dado confiável, não aparece número. O preço é o do arquivo da posição, não a cotação do dia. Proventos entram à parte. Apagar a posição apaga também negociações e valores informados.
- Limites (`Orcamento`, só nas contas): por grupo de gasto e um para o cartão, na mesma tabela, com o nome "Cartão". O do cartão compara com o que veio de fatura ou print no mês mais recente, é escolha da pessoa (não o limite de crédito do banco) e fica fora da soma dos grupos, que já contam essas compras.
- Recorrentes: a api sugere pela repetição (mesmo gasto em 3 dos últimos meses, valor parecido), e o admin decide pela descrição: confirma (podendo corrigir valor e dia), diz que não é recorrente (some de vez) ou adiciona um que ainda não se repetiu. Sugestão sem resposta conta na projeção como antes.
- Retrospectiva do ano (`RetrospectivaDoAno`): por ano, entradas, saídas, quanto das entradas sobrou, mês mais caro e mais econômico, categorias, maior gasto, lugar mais frequente e o dia da semana que mais gastou. Vai no resumo da demo e no histórico da conta, e a imagem para compartilhar é desenhada no navegador.
- Anomalias (`Anomalias`): só no mês mais recente, o gasto 3 vezes acima da mediana da categoria (com pelo menos 5 gastos antes e R$ 100 de diferença) e a mesma cobrança duas vezes no mesmo dia (a partir de R$ 10). Ocultas, provisórias, entradas e movimentações internas ficam de fora.
- Transparência (`GET /transparencia`, pública): só contagens e tempos da demonstração, em memória (`Medicoes`, que também publica um `Meter` para OpenTelemetry). Nunca valor, nome de arquivo, IP ou conteúdo; um teste confere os campos da resposta. A página `/arquitetura` explica o hexágono em 3D.
- Categorização por regras configuráveis (palavras na descrição → categoria), com "Sem categoria" como padrão. `NomeDoLugar` junta o mesmo lugar escrito de jeitos diferentes (maquininha, loja, cidade, parcela), e a correção da pessoa vale para todos eles, menos quando ela deu duas categorias ao mesmo lugar.
- Sugestões de categoria com IA (só nas contas): vão só os nomes dos lugares e a lista de categorias, nunca valores nem datas, e Pix para pessoas fica de fora. A IA nunca muda nada sozinha. Depois de incluir um extrato, o painel conta os lugares sem categoria; pedir as sugestões nessa hora depende de uma chave no perfil, que começa desligada.
- Objetivos (só nas contas): meta, quanto já guardou, prazo e quanto pretende guardar por mês. O guardado pode vir de papéis de renda fixa da posição da B3 (cada um num objetivo só), e o por mês pode ser uma parte do que o aporte põe na renda fixa (somadas, até 100%); os dois são refeitos na leitura (`Objetivo.Atualizado`), e os valores salvos só valem se a posição sumir. Tem links http(s) do que a pessoa quer, que ficam na aba "Links" do modal. A prévia de cada um (título e foto Open Graph) é buscada pela api na hora (`POST /admin/objetivos/previa`, `PreviaDeLinks`), só na internet pública (`RedePublica` confere o IP a cada conexão), com identificação própria, e não é guardada; o navegador recebe a foto da api e não carrega nada do site. Site que recusa (a OLX barra o servidor) fica com o nome tirado do endereço e a foto que a pessoa escolher ou colar, reduzida no navegador e guardada no link; não se disfarça o servidor para passar por bloqueio. Ficam fora de todas as somas do mês, e a api calcula se chega no prazo (`Objetivo`).
- Planejador de aporte (só nas contas, precisa da posição da B3): sugere 30% das entradas do mês (ou do anterior, se o atual mal começou), e a pessoa muda. `DivisaoDoAporte` reparte pelas metas dela, que começam nas porcentagens de hoje: recebe mais quem está mais abaixo, em cotas inteiras, e a renda fixa é uma linha só. O que ela prende não muda. Nada é comprado, e a api nunca escolhe ativo nem meta. Os planos guardados levam o motivo e o preço do dia.
- Cotações: brapi.dev (`Cotacoes:ChaveDaApi`), um código por consulta, guardadas em memória por 30 minutos (o plano gratuito tem 1.000 consultas por mês). Só o código sai. Sem chave ou na falha, vale o preço do arquivo da B3, e a tela diz.
- Explicação do aporte com IA: começa desligada, e a trava fica na api. Vão só códigos, porcentagens, cenários calculados na api e o que a pessoa escrever, nunca valores nem quantidades do plano. Ela explica e não recomenda; a frase com número que não estava nos dados é descartada (`FrasesDaIa`).
- O fechamento automático da área admin só sai quando o mês está completo, e o mesmo mês não é enviado duas vezes, a menos que forçado (pelo painel ou pela CLI).

### Relatório e e-mail
- PDF com QuestPDF: resumo do mês, entradas x saídas dos últimos 12 meses (quando houver histórico), tabela mês a mês, comparação com o mês anterior, gastos por categoria e posição dos investimentos.
- Valores em `pt-BR` (`R$ 1.234,56`), datas `dd/MM/yyyy`.
- E-mail por serviço transacional (Resend, Brevo ou SES), nunca pelo SMTP de uma conta pessoal, para não deixar cópia na caixa de enviados.
- E-mail só existe na conta do dono (`Admin:Email`): o Resend está sem domínio verificado e só entrega para ele. Para as outras contas, o fechamento automático não sai, `POST /admin/fechamento`, `POST /admin/atalho/resumo-semanal` e `POST /admin/atalho/resumo-diario` respondem 403, e o Relatório não mostra "Enviar por e-mail" (a sessão diz `dono`). Elas continuam com o PDF para baixar. A demonstração não envia e-mail.
- Login: `GET /admin/google/entrar` guarda o estado num cookie `SameSite=Lax` de 10 minutos e manda para o Google, pedindo só `openid email profile`; `GET /admin/google/retorno` confere o estado, troca o código pelo token do lado da api, aceita só e-mail verificado e abre a sessão. O token do Google é usado uma vez e não é guardado. Sessão de 7 dias em cookie `HttpOnly` e `SameSite=Strict`: em produção a Vercel repassa `/api/admin` para a api, no mesmo domínio do front, e o Google volta para `/api/admin/google/retorno`. Ida e volta têm limite de requisições por IP.

## Web (`web/`)

### Stack
- React 19 + TypeScript + Vite
- Tailwind CSS 4 + shadcn/ui + lucide-react
- Recharts para os gráficos
- Motion (antigo Framer Motion) para animações, sempre respeitando "reduzir movimento" (`MotionConfig reducedMotion="user"`)
- Vitest + Testing Library

### Comandos

```bash
cd web
npm run dev         # sobe o front
npm test            # roda os testes uma vez
npm run build       # typecheck + build
```

### Estrutura

```
web/src/
  app/              composição das telas e navegação
  shared/           ui (shadcn), utilitários (formatar moeda e data) e estilos
  modules/<nome>/   uma pasta por funcionalidade (landing, import, dashboard, goals, contribution, report, privacy, admin)
```

### Regras do web
- Cada módulo expõe uma API pública (`index.ts`). Outros módulos importam só dela.
- Toda chamada à API fica no `api.ts` do módulo dono, nunca dentro de componentes. O endereço vem de `VITE_URL_DA_API`.
- O front não calcula o fechamento: ele mostra o que a API devolve.
- `localStorage` guarda só preferências do navegador (tema e quais contas aparecem no saldo da visão geral, só nomes de banco), com leitura e escrita protegidas por `try/catch`. Nunca guarda extrato, transações nem tokens: a sessão da conta vive num cookie `HttpOnly`.
- `sessionStorage` guarda só que a abertura do site já tocou nesta aba.
- A única exceção é o último arquivo enviado na demonstração: fica no IndexedDB do próprio navegador por 7 dias (`modules/import/arquivosSalvos.ts`), para importar de novo. A tela de envio avisa disso, o botão "Apagar" apaga na hora, e ele nunca volta ao servidor sem a pessoa mandar. "Salvar na minha conta" guarda o arquivo ali antes do login, e o painel o envia para a conta na volta e o esquece.
- Toda chamada à área admin passa por `chamarAdmin` (`shared/http/admin.ts`), que manda o cookie e o cabeçalho `X-Hds-Admin`.

### Design
- Toda mudança de interface segue `web/docs/design.md`.
- Escolha numa lista é sempre o `Seletor` de `shared`, nunca o `<select>` do navegador. Botão que apaga é sempre o `BotaoDeApagar`: lixeira e a palavra "Apagar".
- Use os tokens de cor e espaçamento de `src/shared/styles`, nunca cores soltas. Os tokens já nascem seguindo o design: sem preto e branco puros, neutros levemente tingidos numa só temperatura, escala de 4/8.
- Tema claro e escuro. No escuro, elevação por diferença de brilho, sem sombras.
- Gráficos usam uma paleta própria nos tokens, com brilhos distintos entre as séries e cores que funcionam nos dois temas. Entrada e saída nunca se distinguem só pela cor: use também sinal, rótulo ou ícone.
- O PDF do relatório segue as mesmas regras de cor, escala e tipografia do web, com as cores vindas de um lugar só na api.
