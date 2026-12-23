using System.Globalization;
using System.Text.RegularExpressions;
using HdsFinance.Application.Extratos;
using HdsFinance.Domain;

namespace HdsFinance.Infrastructure.Extratos;

/// <summary>
/// CSV da conta do Santander: separado por ponto e vírgula, do mais novo para o mais antigo, com a descrição do Pix
/// quebrada em duas linhas (o tipo e o nome). O saldo de cada linha vem junto, e o da primeira é o saldo final.
/// </summary>
internal static partial class LeitorCsvSantander
{
    private const string Cabecalho = "DATA DESCRICAO VALOR SALDO";

    public static bool Reconhece(string texto) =>
        texto.Split('\n').Take(15).Any(l => TextoNormalizado.ParaComparar(l.Trim()) == Cabecalho);

    public static ResultadoDaLeitura Ler(string texto)
    {
        var registros = LinhaDeCsv.Registros(texto, ';');
        var periodo = registros.Select(r => Periodo().Match(string.Join(';', r.Campos))).FirstOrDefault(m => m.Success);
        var transacoes = new List<Transacao>();
        decimal? saldoFinal = null;
        foreach (var (linha, campos) in registros.SkipWhile(r => TextoNormalizado.ParaComparar(string.Join(';', r.Campos)) != Cabecalho).Skip(1))
        {
            if (campos.All(string.IsNullOrWhiteSpace))
            {
                continue;
            }

            if (campos.Count < 4)
            {
                return new ResultadoDaLeitura.Falha(linha, "Linha com colunas faltando.");
            }

            if (!DateOnly.TryParseExact(campos[0].Trim(), "dd/MM/yyyy", CultureInfo.InvariantCulture, DateTimeStyles.None, out var data))
            {
                return new ResultadoDaLeitura.Falha(linha, "Data da transação inválida.");
            }

            if (!ValorEmReais.TentarLer(campos[2], out var valor) || !ValorEmReais.TentarLer(campos[3], out var saldo))
            {
                return new ResultadoDaLeitura.Falha(linha, "Valor da transação inválido.");
            }

            saldoFinal ??= saldo;
            var partes = campos[1].Split('\n').Select(p => DocumentosNaDescricao.Tirar(p.Trim())).Where(p => p.Length > 0);
            var descricao = string.Join(" - ", partes);
            // O saldo depois da linha separa dois Pix iguais no mesmo dia.
            var chave = string.Create(CultureInfo.InvariantCulture, $"santander:{data:yyyyMMdd}:{valor:0.00}:{saldo:0.00}");
            transacoes.Add(new Transacao(data, valor, descricao, TipoDeTransacao.Comum, chave) { Banco = Banco.Santander });
        }

        transacoes.Reverse();
        var cobertoAte = periodo is not null
            && DateOnly.TryParseExact(periodo.Groups["fim"].Value, "dd/MM/yyyy", CultureInfo.InvariantCulture, DateTimeStyles.None, out var fim)
                ? fim
                : (DateOnly?)null;
        return transacoes.Count == 0
            ? new ResultadoDaLeitura.Falha(1, "Nenhuma transação encontrada no extrato.")
            : new ResultadoDaLeitura.Sucesso(transacoes, saldoFinal, cobertoAte) { Banco = Banco.Santander };
    }

    [GeneratedRegex(@"\d{2}/\d{2}/\d{4} a (?<fim>\d{2}/\d{2}/\d{4})")]
    private static partial Regex Periodo();
}
