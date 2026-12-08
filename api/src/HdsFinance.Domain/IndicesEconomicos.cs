namespace HdsFinance.Domain;

/// <summary>Variação de um índice num mês, em porcentagem (1,05 = 1,05%).</summary>
public sealed record IndiceMensal(MesDeReferencia Mes, decimal Percentual);

/// <summary>
/// CDI, IPCA e Selic, que são públicos e iguais para todo mundo. Servem de régua para os investimentos e os gastos.
/// Cada índice traz o último mês publicado: o IPCA sai só por volta do dia 10 do mês seguinte.
/// </summary>
public sealed record IndicesEconomicos(
    IndiceMensal? CdiNoMes,
    decimal? Cdi12Meses,
    IndiceMensal? IpcaNoMes,
    decimal? Ipca12Meses,
    decimal? SelicMeta)
{
    private const int MesesDoAcumulado = 12;

    public static IndicesEconomicos De(IReadOnlyList<IndiceMensal> cdi, IReadOnlyList<IndiceMensal> ipca, decimal? selicMeta) =>
        new(Ultimo(cdi), Acumulado(cdi), Ultimo(ipca), Acumulado(ipca), selicMeta);

    /// <summary>
    /// Quanto o aplicado renderia no mês a 100% do CDI. É estimativa: o extrato não traz o rendimento de verdade.
    /// </summary>
    public decimal? RendimentoNoMes(decimal aplicado) =>
        CdiNoMes is { } cdi && aplicado > 0 ? Math.Round(aplicado * cdi.Percentual / 100m, 2) : null;

    private static IndiceMensal? Ultimo(IReadOnlyList<IndiceMensal> serie) => serie.MaxBy(i => (i.Mes.Ano, i.Mes.Mes));

    /// <summary>Juros compostos dos 12 últimos meses, só se eles vierem seguidos.</summary>
    private static decimal? Acumulado(IReadOnlyList<IndiceMensal> serie)
    {
        var ultimos = serie.OrderByDescending(i => (i.Mes.Ano, i.Mes.Mes)).Take(MesesDoAcumulado).ToList();
        if (ultimos.Count < MesesDoAcumulado)
        {
            return null;
        }

        var primeiroDia = new DateOnly(ultimos[0].Mes.Ano, ultimos[0].Mes.Mes, 1);
        for (var i = 1; i < ultimos.Count; i++)
        {
            if (ultimos[i].Mes != MesDeReferencia.De(primeiroDia.AddMonths(-i)))
            {
                return null;
            }
        }

        var fator = ultimos.Aggregate(1m, (acumulado, indice) => acumulado * (1 + indice.Percentual / 100m));
        return Math.Round((fator - 1) * 100m, 2);
    }
}
