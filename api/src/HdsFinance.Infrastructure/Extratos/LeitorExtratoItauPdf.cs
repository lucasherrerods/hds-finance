using System.Globalization;
using System.Text.RegularExpressions;
using HdsFinance.Application.Extratos;
using HdsFinance.Domain;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Content;
using UglyToad.PdfPig.Exceptions;

namespace HdsFinance.Infrastructure.Extratos;

/// <summary>
/// PDF do extrato da conta do Itaú. Os lançamentos vêm do mais novo para o mais antigo, com o saldo do dia numa linha
/// só dele, e o texto das colunas "Lançamentos" e "Descrição" quebra em várias linhas: as colunas se separam pela
/// posição do cabeçalho. Os lançamentos futuros, que vêm antes, e a posição consolidada, depois, ficam de fora.
/// </summary>
public sealed partial class LeitorExtratoItauPdf : ILeitorDeExtrato
{
    public const string NaoEhExtrato = "O arquivo não parece um extrato da conta do Itaú.";

    // O valor é alinhado à direita e pode começar antes do título da coluna.
    private const double RecuoDoValor = 60;
    private const double RecuoDoSaldo = 15;

    public FormatoDeExtrato Formato => FormatoDeExtrato.Pdf;

    public async Task<ResultadoDaLeitura> LerAsync(Stream conteudo, CancellationToken cancelamento = default)
    {
        using var memoria = new MemoryStream();
        await conteudo.CopyToAsync(memoria, cancelamento);
        try
        {
            using var documento = PdfDocument.Open(memoria.ToArray());
            return Interpretar(documento.GetPages().SelectMany(LinhasDoPdf.Agrupar).ToList());
        }
        catch (PdfDocumentEncryptedException)
        {
            return new ResultadoDaLeitura.Falha(1, "O PDF tem senha. Exporte o extrato sem senha.");
        }
        catch (Exception erro) when (erro is not OutOfMemoryException)
        {
            // A biblioteca lança tipos variados para PDF quebrado, e a mensagem dela pode citar o conteúdo.
            return new ResultadoDaLeitura.Falha(1, "Não foi possível ler o PDF.");
        }
    }

    /// <summary>Para o painel saber que um PDF é extrato do Itaú, e não fatura, sem ler os lançamentos.</summary>
    public static bool Reconhece(byte[] conteudo)
    {
        try
        {
            using var documento = PdfDocument.Open(conteudo);
            return EhExtrato(documento.GetPages().SelectMany(LinhasDoPdf.Agrupar).Select(Texto).ToList());
        }
        catch (Exception erro) when (erro is not OutOfMemoryException)
        {
            return false;
        }
    }

    private static bool EhExtrato(List<string> linhas) =>
        linhas.Any(l => l.Contains("EXTRATO CONTA CORRENTE", StringComparison.Ordinal))
        && linhas.Any(l => l.StartsWith("PERIODO DE VISUALIZACAO", StringComparison.Ordinal));

    private static string Texto(List<Word> palavras) => TextoNormalizado.De(string.Join(' ', palavras.Select(p => p.Text)));

    private static ResultadoDaLeitura Interpretar(List<List<Word>> linhas)
    {
        var textos = linhas.Select(Texto).ToList();
        if (!EhExtrato(textos))
        {
            return new ResultadoDaLeitura.Falha(1, NaoEhExtrato);
        }

        var lidos = new List<Lancamento>();
        Colunas? colunas = null;
        decimal? saldoFinal = null;
        var dentro = false;
        Lancamento? atual = null;
        for (var i = 0; i < linhas.Count; i++)
        {
            var texto = textos[i];
            if (texto.StartsWith("POSICAO CONSOLIDADA", StringComparison.Ordinal))
            {
                break;
            }

            if (texto.StartsWith("LANCAMENTOS", StringComparison.Ordinal) && !texto.Contains("DESCRICAO", StringComparison.Ordinal))
            {
                dentro = texto == "LANCAMENTOS";
                continue;
            }

            if (texto.StartsWith("DATA LANCAMENTOS DESCRICAO", StringComparison.Ordinal))
            {
                colunas = Colunas.Do(linhas[i]);
                continue;
            }

            if (!dentro || colunas is null)
            {
                continue;
            }

            var palavras = linhas[i];
            if (Data(palavras[0].Text) is { } data)
            {
                atual = null;
                var linha = colunas.Separar(palavras.Skip(1));
                if (linha.Valor is null && linha.Saldo is { } saldo && linha.Lancamento.Count == 0 && linha.Descricao.Count == 0)
                {
                    saldoFinal ??= saldo;
                    continue;
                }

                atual = new Lancamento(i + 1, data, linha.Valor, linha.Lancamento, linha.Descricao);
                lidos.Add(atual);
            }
            else if (atual is not null)
            {
                var continuacao = colunas.Separar(palavras);
                atual.Lancamentos.AddRange(continuacao.Lancamento);
                atual.Descricoes.AddRange(continuacao.Descricao);
                atual.Valor ??= continuacao.Valor;
            }
        }

        var transacoes = new List<Transacao>();
        foreach (var lido in Enumerable.Reverse(lidos))
        {
            if (lido.Valor is not { } valor)
            {
                return new ResultadoDaLeitura.Falha(lido.Linha, "Valor da transação inválido.");
            }

            var lancamento = LeitorFaturaInterPdf.TextoLimpo(string.Join(' ', lido.Lancamentos));
            var descricao = LeitorFaturaInterPdf.TextoLimpo(string.Join(' ', lido.Descricoes));
            var completa = descricao.Length == 0 ? lancamento : $"{lancamento} - {descricao}";
            var chave = string.Create(CultureInfo.InvariantCulture, $"itau:{lido.Data:yyyyMMdd}:{valor:0.00}:{TextoNormalizado.ParaComparar(completa)}");
            transacoes.Add(new Transacao(lido.Data, valor, completa, TipoDeTransacao.Comum, chave) { Banco = Banco.Itau });
        }

        var fim = textos.Select(t => Periodo().Match(t)).FirstOrDefault(m => m.Success);
        DateOnly? cobertoAte = fim is not null ? Data(fim.Groups["fim"].Value) : null;
        return transacoes.Count == 0
            ? new ResultadoDaLeitura.Falha(1, "Nenhuma transação encontrada no extrato.")
            : new ResultadoDaLeitura.Sucesso(transacoes, saldoFinal, cobertoAte) { Banco = Banco.Itau };
    }

    private static DateOnly? Data(string texto) =>
        DateOnly.TryParseExact(texto, "dd/MM/yyyy", CultureInfo.InvariantCulture, DateTimeStyles.None, out var data) ? data : null;

    private sealed record Lancamento(int Linha, DateOnly Data, decimal? Valor, List<string> Lancamentos, List<string> Descricoes)
    {
        public decimal? Valor { get; set; } = Valor;
    }

    private sealed record Linha(List<string> Lancamento, List<string> Descricao, decimal? Valor, decimal? Saldo);

    private sealed record Colunas(double Descricao, double Valor, double Saldo)
    {
        public static Colunas Do(List<Word> cabecalho)
        {
            double Inicio(string titulo) => cabecalho
                .First(p => TextoNormalizado.De(p.Text).StartsWith(titulo, StringComparison.Ordinal)).BoundingBox.Left;
            return new Colunas(Inicio("DESCRI"), Inicio("VALOR"), Inicio("SALDO"));
        }

        public Linha Separar(IEnumerable<Word> palavras)
        {
            var linha = new Linha([], [], null, null);
            decimal? valor = null;
            decimal? saldo = null;
            foreach (var palavra in palavras)
            {
                var esquerda = palavra.BoundingBox.Left;
                if (esquerda >= Valor - RecuoDoValor && Dinheiro().IsMatch(palavra.Text) && ValorEmReais.TentarLer(palavra.Text, out var numero))
                {
                    if (esquerda >= Saldo - RecuoDoSaldo)
                    {
                        saldo = numero;
                    }
                    else
                    {
                        valor = numero;
                    }
                }
                else if (esquerda < Descricao - 5)
                {
                    linha.Lancamento.Add(palavra.Text);
                }
                else
                {
                    linha.Descricao.Add(palavra.Text);
                }
            }

            return linha with { Valor = valor, Saldo = saldo };
        }
    }

    [GeneratedRegex(@"^-?\d{1,3}(?:\.\d{3})*,\d{2}$")]
    private static partial Regex Dinheiro();

    [GeneratedRegex(@"ATE (?<fim>\d{2}/\d{2}/\d{4})")]
    private static partial Regex Periodo();
}
