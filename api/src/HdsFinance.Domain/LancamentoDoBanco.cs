namespace HdsFinance.Domain;

/// <summary>
/// O que chega pela conexão com o banco, sem arquivo. O mesmo lançamento pode vir também num extrato, com outro id e outro texto,
/// então os dois se reconhecem pelo valor e pela data.
/// </summary>
public static class LancamentoDoBanco
{
    public const string PrefixoDaChave = "banco:";

    private const int DiasDeDiferenca = 1;
    private const int DiasAteOPagamento = 60;
    private const int DiasDepoisDaCompra = 5;

    private static readonly string[] TermosDePagamento = ["PAGAMENTO", "PAGTO"];
    private static readonly string[] TermosDeFatura = ["FATURA", "CARTAO"];

    public static string Chave(string id) => PrefixoDaChave + id;

    public static bool Veio(Transacao t) => t.IdExterno?.StartsWith(PrefixoDaChave, StringComparison.Ordinal) == true;

    /// <summary>
    /// Tira das novas as que o histórico já tem pelo outro caminho (arquivo ou conexão). Cada guardada vale por uma nova:
    /// dois lançamentos iguais no mesmo dia continuam dois.
    /// </summary>
    public static IReadOnlyList<Transacao> SemRepetir(IEnumerable<Transacao> guardadas, IReadOnlyList<Transacao> novas)
    {
        var daConta = guardadas.Where(EhDaConta).ToList();
        var pares =
            from n in Enumerable.Range(0, novas.Count)
            where EhDaConta(novas[n])
            from g in Enumerable.Range(0, daConta.Count)
            where Veio(daConta[g]) != Veio(novas[n])
                && daConta[g].Banco == novas[n].Banco
                && daConta[g].Valor == novas[n].Valor
                && Math.Abs(daConta[g].Data.DayNumber - novas[n].Data.DayNumber) <= DiasDeDiferenca
            orderby Math.Abs(daConta[g].Data.DayNumber - novas[n].Data.DayNumber),
                LancamentoRapido.NomeParecido(daConta[g].Descricao, novas[n].Descricao) descending
            select (Nova: n, Guardada: g);
        var repetidas = new HashSet<int>();
        var usadas = new HashSet<int>();
        foreach (var (nova, guardada) in pares.ToList())
        {
            if (!repetidas.Contains(nova) && usadas.Add(guardada))
            {
                repetidas.Add(nova);
            }
        }

        return novas.Where((_, i) => !repetidas.Contains(i)).ToList();
    }

    /// <summary>
    /// O pagamento da fatura não é gasto quando as compras dela já estão no histórico. Sem compras no período,
    /// ele é o único registro do dinheiro que saiu e continua contando.
    /// </summary>
    public static Transacao ReconhecerPagamentoDeFatura(Transacao t, IEnumerable<Transacao> historico) =>
        t is { Tipo: TipoDeTransacao.Comum, Valor: < 0 }
        && TextoNormalizado.ContemAlgum(t.Descricao, TermosDePagamento)
        && TextoNormalizado.ContemAlgum(t.Descricao, TermosDeFatura)
        && historico.Any(c => c.EhDoCartao && c.Banco == t.Banco
            && c.Data >= t.Data.AddDays(-DiasAteOPagamento) && c.Data <= t.Data.AddDays(-DiasDepoisDaCompra))
            ? t with { Tipo = TipoDeTransacao.PagamentoDeFatura }
            : t;

    private static bool EhDaConta(Transacao t) => t.Tipo != TipoDeTransacao.CompraNoCartao && !ConciliacaoDaFatura.EhMarca(t);
}
