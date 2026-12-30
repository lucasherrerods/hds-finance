using HdsFinance.Application.Acesso;
using System.Globalization;
using HdsFinance.Application.Extratos;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Relatorios;
using HdsFinance.Domain;
using HdsFinance.Infrastructure;
using HdsFinance.Infrastructure.Extratos;
using HdsFinance.Infrastructure.Notificacoes;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

const string Uso = """
    Uso:
      importar <extrato .ofx ou .csv>
      conferir <arquivo> [...]   (só lê e confere, sem gravar)
      conferir-banco             (compara a conexão do Pluggy com o histórico, sem gravar)
      relatorio [--mes AAAA-MM] [--saida arquivo.pdf] [--enviar] [--forcar]
      chaves-de-notificacao      (gera o par de chaves das notificações no celular)
    """;

var ptBr = CultureInfo.GetCultureInfo("pt-BR");

if (args is ["conferir", .. var faturas] && faturas.Length > 0)
{
    return Conferir(faturas);
}

if (args is ["chaves-de-notificacao"])
{
    var (publica, privada) = ChavesDoPush.Gerar();
    Console.WriteLine($"Notificacoes__ChavePublica={publica}");
    Console.WriteLine($"Notificacoes__ChavePrivada={privada}");
    return 0;
}

var builder = Host.CreateApplicationBuilder(new HostApplicationBuilderSettings { ContentRootPath = AppContext.BaseDirectory });
builder.Configuration.AddUserSecrets(Composicao.IdDosSegredos);
builder.Logging.SetMinimumLevel(LogLevel.Warning);
builder.Services.AdicionarNucleo(builder.Configuration);
builder.Services.AdicionarAdmin(builder.Configuration);
using var host = builder.Build();
// A conferência promete não gravar nada, e atualizar as tabelas também é gravar.
if (args is not ["conferir-banco"])
{
    await host.Services.PrepararBancoAsync();
}

await using var escopo = host.Services.CreateAsyncScope();
var servicos = escopo.ServiceProvider;

// A Cli é do dono: lê e grava na conta dele. Antes de ele entrar no site pela primeira vez, ficam os dados sem dono.
var dono = servicos.GetRequiredService<ConfiguracaoDoDono>().Email is { Length: > 0 } emailDoDono
    ? await servicos.GetRequiredService<IRepositorioDeUsuarios>().PorEmailAsync(emailDoDono)
    : null;
servicos.GetRequiredService<UsuarioAtual>().Definir(dono?.Id ?? Guid.Empty, dono: true);

return args switch
{
    ["importar", var caminho] => await ImportarAsync(caminho),
    ["conferir-banco"] => await ConferirBancoAsync(),
    ["relatorio", .. var opcoes] => await RelatorioAsync(opcoes),
    _ => Erro(Uso),
};

// Só contagens: nenhum valor, nome ou data de lançamento vai para a tela.
async Task<int> ConferirBancoAsync()
{
    if (!servicos.GetRequiredService<IConexaoComBanco>().Configurada)
    {
        return Erro("Defina Pluggy:ClientId, Pluggy:ClientSecret e Pluggy:ItemId com dotnet user-secrets.");
    }

    var (conferencia, falha) = await servicos.GetRequiredService<ConferirBanco>().ExecutarAsync();
    if (conferencia is not { } c)
    {
        return Erro(
            falha switch
            {
                FalhaDoBanco.AutorizacaoVencida => "A autorização do banco venceu: renove no Pluggy Passport.",
                FalhaDoBanco.ChaveRecusada => "O Pluggy recusou a chave: confira o Client ID, o Client Secret e o Item ID.",
                _ => "O Pluggy não respondeu, ou ainda não leu o banco.",
            },
            1);
    }

    Console.WriteLine($"Banco lido em {TimeZoneInfo.ConvertTime(c.LidoEm, servicos.GetRequiredService<TimeProvider>().LocalTimeZone):dd/MM/yyyy HH:mm}");
    Console.WriteLine($"Conta: {c.NaConta} lançamentos em 90 dias. No período dos seus arquivos, {c.IguaisAosArquivos} de {c.NoPeriodoDosArquivos} batem.");
    Console.WriteLine($"Cartão: {c.NoCartao} lançamentos. Faturas que fecham com o total: {c.FaturasQueFecham} de {c.Faturas}.");
    Console.WriteLine(c.InvestimentosBatem switch
    {
        null => $"Investimentos: {c.Investimentos}, sem posição da B3 para comparar.",
        true => $"Investimentos: {c.Investimentos}, os mesmos da posição da B3.",
        false => $"Investimentos: {c.Investimentos}, diferentes da posição da B3. Ela continua vindo do Excel.",
    });
    Console.WriteLine("Nada foi gravado.");
    return 0;
}

async Task<int> ImportarAsync(string caminho)
{
    if (FormatosDeExtrato.PeloNomeDoArquivo(caminho) is not { } formato)
    {
        return Erro("Formato não suportado: use um arquivo .ofx ou .csv.");
    }

    if (!File.Exists(caminho))
    {
        return Erro("Arquivo não encontrado.");
    }

    await using var arquivo = File.OpenRead(caminho);
    var resultado = await servicos.GetRequiredService<ProcessarExtratoRecebido>().ExecutarAsync(arquivo, formato);

    if (resultado.Importacao is ResultadoDaImportacao.ArquivoInvalido invalido)
    {
        return Erro($"Arquivo inválido na linha {invalido.Linha}: {invalido.Motivo}", 1);
    }

    if (resultado.Importacao is not ResultadoDaImportacao.Importado importado)
    {
        return Erro("Formato não suportado.");
    }

    Console.WriteLine($"Transações novas: {importado.Novas} (já existiam: {importado.Duplicadas})");
    foreach (var resumo in (await servicos.GetRequiredService<FecharMes>().MesesAsync()).TakeLast(3))
    {
        Console.WriteLine();
        Console.WriteLine($"{resumo.Mes}");
        Console.WriteLine($"  Entradas:  {resumo.Entradas.ToString("C", ptBr)}");
        Console.WriteLine($"  Saídas:    {resumo.Saidas.ToString("C", ptBr)}");
        Console.WriteLine($"  Resultado: {resumo.Resultado.ToString("C", ptBr)}");
        Console.WriteLine($"  Investimentos e transferências: {resumo.InvestimentosETransferencias.ToString("C", ptBr)}");
        if (resumo.Emprestimos != 0m)
        {
            Console.WriteLine($"  Empréstimos recebidos: {resumo.Emprestimos.ToString("C", ptBr)}");
        }

        Console.WriteLine($"  Saldo:     {Saldo(resumo.SaldoInicial)} → {Saldo(resumo.SaldoFinal)}");
    }

    Console.WriteLine();
    Console.WriteLine(TextoDoFechamento.De(resultado.Fechamento));
    return 0;
}

async Task<int> RelatorioAsync(string[] opcoes)
{
    MesDeReferencia? mes = null;
    string? saida = null;
    var enviar = false;
    var forcar = false;
    for (var i = 0; i < opcoes.Length; i++)
    {
        switch (opcoes[i])
        {
            case "--mes" when i + 1 < opcoes.Length:
                mes = MesDeReferencia.TentarLer(opcoes[++i]);
                if (mes is null)
                {
                    return Erro("Mês inválido: use AAAA-MM, por exemplo 2026-10.");
                }

                break;
            case "--saida" when i + 1 < opcoes.Length:
                saida = opcoes[++i];
                break;
            case "--enviar":
                enviar = true;
                break;
            case "--forcar":
                forcar = true;
                break;
            default:
                return Erro(Uso);
        }
    }

    var fechar = servicos.GetRequiredService<FecharMes>();
    if (await fechar.GerarAsync(mes) is not ResultadoDoRelatorio.Gerado gerado)
    {
        return Erro(mes is null ? "Nenhum mês importado ainda." : $"Nenhuma transação em {mes}.", 1);
    }

    saida ??= Path.Combine("relatorios", $"fechamento-{gerado.Mes}.pdf");
    Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(saida))!);
    await File.WriteAllBytesAsync(saida, gerado.Pdf);
    Console.WriteLine($"PDF salvo em {saida}");

    if (!enviar)
    {
        return 0;
    }

    var envio = await fechar.EnviarAsync(gerado.Mes, forcar);
    Console.WriteLine(TextoDoFechamento.De(envio));
    return envio is ResultadoDoFechamento.Enviado ? 0 : 1;
}

// Não mostra compras nem valores, só se a leitura fecha com o total.
int Conferir(string[] caminhos)
{
    string? senha = null;
    // Extrato do Itaú não tem senha; só a fatura pede.
    if (caminhos.Any(c => c.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase) && File.Exists(c) && !LeitorExtratoItauPdf.Reconhece(File.ReadAllBytes(c))))
    {
        Console.Write("Senha do PDF (Enter se não tiver): ");
        senha = LerSenha();
    }

    var falhas = 0;
    foreach (var caminho in caminhos)
    {
        var (ok, texto) = File.Exists(caminho) ? ConferirUm(caminho, senha) : (false, "arquivo não encontrado");
        falhas += ok ? 0 : 1;
        Console.WriteLine($"{Path.GetFileName(caminho)}: {texto}");
    }

    return falhas == 0 ? 0 : 1;
}

(bool Ok, string Texto) ConferirUm(string caminho, string? senha)
{
    var formato = FormatosDeExtrato.PeloNomeDoArquivo(caminho);
    ILeitorDeExtrato? leitor = formato == FormatoDeExtrato.Csv ? new LeitorCsvPorBanco()
        : formato == FormatoDeExtrato.Pdf && LeitorExtratoItauPdf.Reconhece(File.ReadAllBytes(caminho)) ? new LeitorExtratoItauPdf()
        : null;
    if (leitor is not null)
    {
        using var conteudo = File.OpenRead(caminho);
        switch (leitor.LerAsync(conteudo).GetAwaiter().GetResult())
        {
            case ResultadoDaLeitura.Sucesso extrato:
                return (true, $"extrato do {extrato.Banco}, {extrato.Transacoes.Count} linhas, saldo final {(extrato.SaldoFinal is null ? "não informado" : "informado")}");
            case ResultadoDaLeitura.Falha falha when formato == FormatoDeExtrato.Pdf:
                return (false, $"linha {falha.Linha}: {falha.Motivo}");
        }
    }

    return new LeitorDeFaturas().Ler(File.ReadAllBytes(caminho), Path.GetFileName(caminho), senha) switch
    {
        ResultadoDaLeituraDeFatura.Lida { Fatura: var f } => (f.Confere(), $"fatura do {f.Banco}, {(f.Confere() ? "confere" : "NÃO confere")}, {f.Cartoes.Sum(c => c.Linhas.Count)} linhas"),
        ResultadoDaLeituraDeFatura.Invalida i => (false, i.Motivo),
        _ => (false, "senha errada ou ausente"),
    };
}

string LerSenha()
{
    var senha = new System.Text.StringBuilder();
    while (Console.ReadKey(intercept: true) is { Key: not ConsoleKey.Enter } tecla)
    {
        if (tecla.Key == ConsoleKey.Backspace)
        {
            senha.Length = Math.Max(0, senha.Length - 1);
        }
        else
        {
            senha.Append(tecla.KeyChar);
        }
    }

    Console.WriteLine();
    return senha.ToString();
}

int Erro(string mensagem, int codigo = 2)
{
    Console.Error.WriteLine(mensagem);
    return codigo;
}

string Saldo(decimal? valor) => valor?.ToString("C", ptBr) ?? "não informado";
