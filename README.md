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
4. A resposta traz `mensagem` (por exemplo, "R$ 12,34 em Padaria · Alimentação"), `recebido` (o que o atalho mandou) e `transacao` (como ficou guardada). Num erro, `mensagem` diz o motivo: token recusado, valor inválido.
5. Para ver o resultado, adicione **Obter valor do dicionário** (chave `mensagem`, do conteúdo do URL) e **Mostrar notificação** com esse valor.

A categoria é a que você escolheu da última vez no mesmo estabelecimento; sem ela, valem as regras. Só entra o que passa pela Carteira por aproximação: Pix, boleto e compra online continuam vindo do extrato. Existe um token por vez: para trocar de aparelho ou se ele vazar, revogue no mesmo lugar e crie outro.

## Privacidade

A página `/privacidade` do site explica, em linguagem simples, o que acontece com o extrato.

- Extratos, bancos de dados e relatórios nunca entram no repositório.
- No modo demonstração nenhum dado financeiro é armazenado no servidor.
- Os logs não registram valores, descrições de transações nem dados pessoais.
