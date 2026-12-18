namespace HdsFinance.Domain;

public sealed record ValorNoMes(MesDeReferencia Mes, decimal Valor);

/// <summary>Descrição normalizada, quantas vezes apareceu e quanto somou.</summary>
public sealed record LugarFrequente(string Descricao, int Vezes, decimal Total);

/// <summary>O ano em poucos números, para a retrospectiva: só receitas e despesas, como no resumo do mês.</summary>
public sealed record RetrospectivaDoAno(
    int Ano,
    int Meses,
    decimal Entradas,
    decimal Saidas,
    decimal Investido,
    ValorNoMes MesMaisCaro,
    ValorNoMes MesMaisEconomico,
    IReadOnlyList<GastoPorCategoria> Categorias,
    TransacaoCategorizada? MaiorGasto,
    LugarFrequente? LugarMaisFrequente,
    DayOfWeek? DiaDaSemanaQueMaisGasta)
{
    private const int CategoriasNaRetrospectiva = 5;

    public decimal Sobra => Entradas - Saidas;

    /// <summary>Quanto das entradas sobrou, de 0 a 100 (negativo quando gastou mais do que entrou). Nulo sem entradas.</summary>
    public int? PercentualGuardado => Entradas <= 0 ? null : (int)Math.Round(Sobra / Entradas * 100m);

    /// <summary>Uma por ano que tem pelo menos um mês, do mais recente para o mais antigo.</summary>
    public static IReadOnlyList<RetrospectivaDoAno> PorAno(IReadOnlyList<ResumoMensal> meses, IEnumerable<TransacaoCategorizada> transacoes)
    {
        var gastos = transacoes.Where(t => t.EhGastoConfirmado).ToList();
        return meses
            .GroupBy(m => m.Mes.Ano)
            .OrderByDescending(g => g.Key)
            .Select(g => Calcular(g.Key, [.. g], gastos.Where(t => t.Data.Year == g.Key).ToList()))
            .ToList();
    }

    private static RetrospectivaDoAno Calcular(int ano, List<ResumoMensal> meses, List<TransacaoCategorizada> gastos)
    {
        var categorias = meses
            .SelectMany(m => m.GastosPorCategoria)
            .GroupBy(c => c.Categoria)
            .Select(c => new GastoPorCategoria(c.Key, c.Sum(x => x.Valor)))
            .Where(c => c.Valor > 0)
            .OrderByDescending(c => c.Valor)
            .Take(CategoriasNaRetrospectiva)
            .ToList();

        var lugar = gastos
            .GroupBy(t => TextoNormalizado.De(t.Descricao))
            .Where(g => g.Count() > 1)
            .OrderByDescending(g => g.Count()).ThenByDescending(g => -g.Sum(t => t.Valor))
            .Select(g => new LugarFrequente(g.Key, g.Count(), -g.Sum(t => t.Valor)))
            .FirstOrDefault();

        DayOfWeek? dia = gastos.Count == 0 ? null : gastos
            .GroupBy(t => t.Data.DayOfWeek)
            .OrderByDescending(g => -g.Sum(t => t.Valor))
            .First().Key;

        return new RetrospectivaDoAno(
            ano,
            meses.Count,
            meses.Sum(m => m.Entradas),
            meses.Sum(m => m.Saidas),
            meses.Sum(m => m.Investimentos.Aplicado - m.Investimentos.Resgatado),
            NoMes(meses.MaxBy(m => m.Saidas)!),
            NoMes(meses.MinBy(m => m.Saidas)!),
            categorias,
            gastos.MinBy(t => t.Valor),
            lugar,
            dia);
    }

    private static ValorNoMes NoMes(ResumoMensal m) => new(m.Mes, m.Saidas);

}
