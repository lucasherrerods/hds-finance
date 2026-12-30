namespace HdsFinance.Domain;

/// <summary>O que os prints trazem: as compras novas e, pela chave guardada, as do atalho que eles mostram ser do cartão de crédito.</summary>
public sealed record ComprasDosPrints(IReadOnlyList<Transacao> Novas, IReadOnlyDictionary<string, Transacao> DoAtalho);

/// <summary>
/// Compras da fatura que ainda não fechou, lidas dos prints ou da conexão com o banco. Entram como provisórias, como o aviso do atalho,
/// e somem quando a fatura em PDF traz as mesmas compras.
/// </summary>
public static class FaturaAberta
{
    private const string PrefixoDaChave = LancamentoRapido.PrefixoDaChave + "fatura-aberta:";

    /// <summary>
    /// Novas são só as que o histórico ainda não tem. Cada compra guardada vale por uma lida: duas iguais no mesmo dia
    /// continuam duas, e enviar os mesmos prints de novo não traz nada. A compra avisada pelo atalho passa a ser
    /// do print, com a data da fatura, e mantém o nome e a categoria.
    /// </summary>
    public static ComprasDosPrints Comparar(IEnumerable<Transacao> guardadas, IEnumerable<LinhaDaFatura> lidas, Func<string> novoId)
    {
        var compras = lidas.Where(l => !l.EhPagamento).Select(l => new Transacao(
            l.DataDaCobranca, l.Valor, l.Descricao, TipoDeTransacao.CompraNoCartao, l.IdNoBanco is { } id ? ChaveDoBanco(id) : PrefixoDaChave + novoId())).ToList();
        // O aviso do atalho já confirmado pelo banco sai antes, para não valer por outra compra.
        var conhecidas = LancamentoRapido.Conciliar(guardadas)
            .Where(t => t.Tipo == TipoDeTransacao.CompraNoCartao && t.Banco == Banco.Inter)
            .ToList();

        var pares =
            from c in Enumerable.Range(0, compras.Count)
            from g in Enumerable.Range(0, conhecidas.Count)
            where conhecidas[g].Valor == compras[c].Valor && MesmoDia(conhecidas[g], compras[c].Data)
            orderby LancamentoRapido.NomeParecido(conhecidas[g].Descricao, compras[c].Descricao) descending,
                Math.Abs(conhecidas[g].Data.DayNumber - compras[c].Data.DayNumber)
            select (Compra: c, Guardada: g);
        var repetidas = new HashSet<int>();
        var usadas = new HashSet<int>();
        var doAtalho = new Dictionary<string, Transacao>();
        foreach (var (compra, guardada) in pares.ToList())
        {
            if (!repetidas.Contains(compra) && usadas.Add(guardada))
            {
                repetidas.Add(compra);
                if (conhecidas[guardada] is var aviso && LancamentoRapido.VeioDoAtalho(aviso))
                {
                    doAtalho[aviso.ChaveDeDeduplicacao] = aviso with { Data = compras[compra].Data, IdExterno = compras[compra].IdExterno };
                }
            }
        }

        return new ComprasDosPrints(compras.Where((_, i) => !repetidas.Contains(i)).ToList(), doAtalho);
    }

    /// <summary>
    /// Compras dos prints que a fatura fechada deveria ter trazido e não trouxe, quase sempre um valor lido errado.
    /// As de depois da última compra dela ficam de fora: são da próxima.
    /// </summary>
    public static IReadOnlyList<Transacao> Sobras(IEnumerable<Transacao> guardadas, Fatura fatura)
    {
        var compras = fatura.Banco == Banco.Inter
            ? fatura.ParaTransacoes().Where(t => t.Tipo == TipoDeTransacao.CompraNoCartao && t.Data < fatura.Vencimento).Select(t => t.Data).ToList()
            : [];
        return compras.Count == 0
            ? []
            : LancamentoRapido.Conciliar(guardadas).Where(t => VeioDoPrint(t) && t.Data <= compras.Max()).OrderBy(t => t.Data).ToArray();
    }

    public static string ChaveDoBanco(string id) => $"{PrefixoDaChave}banco:{id}";

    internal static bool VeioDoPrint(Transacao t) => t.IdExterno?.StartsWith(PrefixoDaChave, StringComparison.Ordinal) == true;

    /// <summary>O print e a fatura trazem a data do banco; só o aviso do atalho pode divergir em alguns dias.</summary>
    private static bool MesmoDia(Transacao guardada, DateOnly lida) =>
        LancamentoRapido.VeioDoAtalho(guardada) ? LancamentoRapido.DataProxima(guardada.Data, lida) : guardada.Data == lida;
}
