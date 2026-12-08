using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class IndicesEconomicosTestes
{
    private static List<IndiceMensal> Serie(int meses, decimal percentual) =>
        Enumerable.Range(0, meses).Select(i => new IndiceMensal(MesDeReferencia.De(new DateOnly(2025, 12, 1).AddMonths(i)), percentual)).ToList();

    [Fact]
    public void Doze_meses_acumulam_por_juros_compostos()
    {
        // 1% ao mês por 12 meses: 1,01^12 - 1 = 12,68%.
        var indices = IndicesEconomicos.De(Serie(13, 1m), Serie(12, 0.5m), 15m);

        indices.CdiNoMes.Should().Be(new IndiceMensal(new MesDeReferencia(2026, 12), 1m));
        indices.Cdi12Meses.Should().Be(12.68m);
        indices.IpcaNoMes!.Mes.Should().Be(new MesDeReferencia(2026, 11));
        indices.Ipca12Meses.Should().Be(6.17m);
        indices.SelicMeta.Should().Be(15m);
    }

    [Fact]
    public void Sem_doze_meses_seguidos_o_acumulado_fica_sem_valor()
    {
        var indices = IndicesEconomicos.De(Serie(11, 1m), [], null);

        indices.Cdi12Meses.Should().BeNull();
        indices.IpcaNoMes.Should().BeNull();
        indices.Ipca12Meses.Should().BeNull();
    }

    [Fact]
    public void Buraco_na_serie_nao_entra_no_acumulado()
    {
        var serie = Serie(13, 1m);
        serie.RemoveAt(5);

        IndicesEconomicos.De(serie, [], null).Cdi12Meses.Should().BeNull();
    }

    [Fact]
    public void Estima_o_rendimento_do_aplicado_pelo_cdi_do_mes()
    {
        var indices = IndicesEconomicos.De(Serie(1, 1.05m), [], null);

        indices.RendimentoNoMes(10_000m).Should().Be(105m);
        indices.RendimentoNoMes(0m).Should().BeNull();
        IndicesEconomicos.De([], [], null).RendimentoNoMes(10_000m).Should().BeNull();
    }
}
