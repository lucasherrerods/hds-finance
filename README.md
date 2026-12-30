# hds-finance

Fechamento mensal das finanças a partir dos extratos do Banco Inter.

O Inter mostra o extrato e o saldo dos investimentos, mas não oferece uma visão consolidada do mês: entradas x saídas, evolução do saldo, gastos por categoria e posição dos investimentos, num lugar só. Também não há API de leitura de extrato para pessoa física. O hds-finance resolve isso a partir do arquivo que o próprio banco exporta (`.ofx` ou `.csv`).

## Como funciona

1. Exporte o extrato no app ou no site do Inter.
2. Envie o arquivo pelo painel web.
3. O hds-finance lê as transações, categoriza e calcula o fechamento do mês.
4. O resultado aparece num painel com gráficos e num PDF para baixar.

## Modos

| | Conta | Demonstração |
|---|---|---|
| Para quem | quem entrar com o Google | quem quiser testar, sem conta |
| Armazenamento | Postgres, cada conta vê só os próprios dados | nenhum: tudo em memória |
| Entrada | incluir extrato no painel, e a compra feita com o iPhone pelo atalho | upload |
| Saída | painel, PDF e, para o dono, fechamento por e-mail | painel, PDF e imagem para baixar ou compartilhar |

Na demonstração o servidor não guarda nada: o extrato é processado durante a requisição e descartado. Quem gostou pode entrar com o Google e salvar na conta o que acabou de testar; a partir daí, o histórico fica guardado só para essa conta, que baixa os próprios dados ou se apaga pelo menu do painel.

## Stack

- **API:** .NET 9, ASP.NET Core, EF Core + Postgres, QuestPDF
- **Web:** React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui, Recharts
- **Testes:** xUnit, FluentAssertions, NSubstitute, Vitest, Testing Library
- **Arquitetura:** hexagonal (portas e adaptadores), com TDD

## Estrutura

```
api/    backend .NET (domínio, casos de uso, adaptadores, API, CLI)
web/    front React
docs/   arquitetura e imagens (images/)
```

## Rodando

```bash
cd api && dotnet test
cd api && dotnet run --project src/HdsFinance.Api
cd web && npm install && npm run dev
```

Para ler um extrato pelo terminal, sem gravar nada:

```bash
cd api && dotnet run --project src/HdsFinance.Cli -- importar caminho/extrato.ofx
```

O comando mostra quantas transações leu e as entradas, saídas e o resultado de cada mês.

Para testar pela tela, suba a API e o web em dois terminais, copie `web/.env.example` para `web/.env` e abra `http://localhost:5173`. O extrato enviado é lido em memória e descartado ao fim da requisição.

## Atalho do iPhone (conta)

A compra paga com a Carteira do iPhone (Apple Pay) entra no painel na hora, como "a confirmar". Quando o extrato ou a fatura trazem a mesma compra (mesmo valor, data próxima), o aviso some e fica a versão do banco. O fechamento enviado por e-mail sai só com o que veio do banco.

1. No painel da conta, em Relatório → Atalho do iPhone, crie um token e copie. Ele aparece uma vez só.
2. No app Atalhos, crie uma automação pessoal **Transação**, escolha os cartões e marque para rodar sem perguntar.
3. Adicione a ação **Obter conteúdo do URL**:
   - URL: `https://<seu-site>/api/admin/atalho/lancamentos`
   - Método: `POST`
   - Cabeçalhos: `Authorization` = `Bearer <token>` e `X-Hds-Admin` = `1`
   - Corpo JSON: `valor` = Quantia, `estabelecimento` = Comerciante, `cartao` = Cartão ou Passe
4. A resposta é um JSON curto: `valor`, `estabelecimento`, `cartao`, `categoria` e `status` (200). Num erro, vêm `status`, `mensagem` com o motivo (token recusado, valor inválido) e o que o atalho mandou.
5. Para ver o resultado, adicione **Mostrar notificação** com o conteúdo do URL.

A categoria é a que você escolheu da última vez no mesmo estabelecimento; sem ela, valem as regras. Só entra o que passa pela Carteira por aproximação: Pix, boleto e compra online continuam vindo do extrato. Existe um token por vez: para trocar de aparelho ou se ele vazar, revogue no mesmo lugar e crie outro.

## Notificações no celular (conta)

O site avisa quando uma compra do atalho faz um grupo passar de 80% ou chegar ao limite do mês, resume o dia à noite, lembra da conta que costuma cair amanhã, traz o resumo da semana na segunda e conta quando o mês fica completo. Também avisa quando a fatura está para vencer e o pagamento ainda não apareceu na conta. Liga e desliga em Seu perfil. Os avisos nunca mostram valores, porque aparecem na tela bloqueada.

1. No iPhone (iOS 16.4 ou mais novo), abra o site no Safari e toque em Compartilhar → **Adicionar à Tela de Início**. No Android e no computador, esse passo é opcional.
2. Abra pelo ícone novo, entre na conta e toque em **Ativar notificações**, em Seu perfil.

Para ligar no servidor, gere o par de chaves uma vez com `dotnet run --project src/HdsFinance.Cli -- chaves-de-notificacao` e defina as duas variáveis que ele mostra. Trocar as chaves depois obriga cada aparelho a ativar de novo.

Os avisos da manhã e da noite dependem do agendamento em `.github/workflows/avisos.yml`, que pede os segredos `HDS_URL_DA_API` e `HDS_TOKEN_DO_ATALHO` no repositório.

## Conexão com o banco (só a conta do dono)

No lugar de exportar arquivos, o dono pode ler a própria conta pelo Open Finance, com o [Pluggy Passport](https://www.pluggy.ai/passport), gratuito para uso pessoal e só leitura:

1. Crie a conta no Passport, conecte o banco e ligue **Acesso via API**.
2. Em `api/src/HdsFinance.Cli`, defina `Pluggy:ClientId`, `Pluggy:ClientSecret` e `Pluggy:ItemId` com `dotnet user-secrets`.
3. Confira a leitura, sem gravar nada: `dotnet run --project src/HdsFinance.Cli -- conferir-banco`.
4. Se bater com os seus extratos, defina `Pluggy__ClientId`, `Pluggy__ClientSecret` e `Pluggy__ItemId` no servidor.

## Fatura aberta do cartão (conta)

A fatura em PDF só sai no fechamento. Para ver os gastos antes disso, tire prints da fatura aberta no app do Inter, rolando a lista e deixando uma compra inteira repetida entre um print e o seguinte, e escolha todos em **Incluir extrato**. O navegador lê as imagens no próprio aparelho, sem enviá-las, e mostra as compras para conferir. O que você confirmar entra como "a confirmar", sem duplicar o que o atalho já avisou, e dá lugar à versão oficial quando você incluir a fatura fechada.

## Privacidade

A página `/privacidade` do site explica, em linguagem simples, o que acontece com o extrato.

- Extratos, bancos de dados e relatórios nunca entram no repositório.
- No modo demonstração nenhum dado financeiro é armazenado no servidor.
- Os logs não registram valores, descrições de transações nem dados pessoais.
