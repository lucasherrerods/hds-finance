using System.Globalization;
using System.Text.RegularExpressions;
using HdsFinance.Application.Extratos;
using HdsFinance.Domain;

namespace HdsFinance.Infrastructure.Extratos;

/// <summary>
/// CSV da conta do Banco do Brasil. Traz linhas de saldo no meio ("Saldo do dia", sempre zerado) e o saldo final em "S A L D O".
/// O detalhe começa com a data e a hora da operação e, no Pix, com o documento de quem pagou.
/// </summary>
internal static partial class LeitorCsvBancoDoBrasil
{
    private static readonly string[] LinhasDeSaldo = ["SALDO ANTERIOR", "SALDO DO DIA"];
    private const string SaldoFinal = "S A L D O";

    public static bool Reconhece(string texto) =>
        TextoNormalizado.ParaComparar(texto.Split('\n')[0]).StartsWith("DATA LANCAMENTO DETALHES", StringComparison.Ordinal);

    public static ResultadoDaLeitura Ler(string texto)
    {
        var transacoes = new List<Transacao>();
        decimal? saldoFinal = null;
        DateOnly? cobertoAte = null;
        foreach (var (linha, campos) in LinhaDeCsv.Registros(texto, ',').Skip(1))
        {
            if (campos.All(string.IsNullOrWhiteSpace))
            {
                continue;
            }

            if (campos.Count < 5)
            {
                return new ResultadoDaLeitura.Falha(linha, "Linha com colunas faltando.");
            }

            if (!DateOnly.TryParseExact(campos[0].Trim(), "dd/MM/yyyy", CultureInfo.InvariantCulture, DateTimeStyles.None, out var data))
            {
                return new ResultadoDaLeitura.Falha(linha, "Data da transação inválida.");
            }

            if (!ValorEmReais.TentarLer(campos[4], out var valor))
            {
                return new ResultadoDaLeitura.Falha(linha, "Valor da transação inválido.");
            }

            var lancamento = campos[1].Trim();
            var normalizado = TextoNormalizado.ParaComparar(lancamento);
            if (lancamento == SaldoFinal)
            {
                (saldoFinal, cobertoAte) = (valor, data);
                continue;
            }

            if (LinhasDeSaldo.Contains(normalizado))
            {
                continue;
            }

            var detalhe = DocumentosNaDescricao.Tirar(DataEHora().Replace(campos[2].Trim(), string.Empty));
            var descricao = detalhe.Length == 0 || normalizado.Contains(TextoNormalizado.ParaComparar(detalhe), StringComparison.Ordinal)
                ? lancamento
                : $"{lancamento} - {detalhe}";
            var chave = string.Create(CultureInfo.InvariantCulture, $"bb:{data:yyyyMMdd}:{campos[3].Trim()}:{valor:0.00}:{TextoNormalizado.ParaComparar(descricao)}");
            transacoes.Add(new Transacao(data, valor, descricao, TipoDeTransacao.Comum, chave) { Banco = Banco.BancoDoBrasil });
        }

        return transacoes.Count == 0
            ? new ResultadoDaLeitura.Falha(1, "Nenhuma transação encontrada no extrato.")
            : new ResultadoDaLeitura.Sucesso(transacoes, saldoFinal, cobertoAte) { Banco = Banco.BancoDoBrasil };
    }

    [GeneratedRegex(@"^\d{2}/\d{2} \d{2}:\d{2}\s*")]
    private static partial Regex DataEHora();
}
