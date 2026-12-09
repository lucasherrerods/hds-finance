using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class RitmoDosGastosTestes
{
    private static readonly DateOnly Hoje = new(2026, 11, 3);

    private static Transacao Gasto(DateOnly data, decimal valor) => new(data, -valor, "Mercado", TipoDeTransacao.Comum);

    [Fact]
    public void Soma_o_gasto_de_cada_um_dos_ultimos_sete_dias_mesmo_atravessando_o_mes()
    {
        Transacao[] transacoes =
        [
            Gasto(new DateOnly(2026, 10, 27), 999m),
            Gasto(new DateOnly(2026, 10, 28), 10m),
            Gasto(new DateOnly(2026, 10, 31), 20m),
            Gasto(new DateOnly(2026, 10, 31), 5m),
            new(new DateOnly(2026, 11, 1), 4000m, "Salario", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 11, 2), -500m, "Aplicacao CDB", TipoDeTransacao.MovimentacaoDeInvestimento),
            Gasto(Hoje, 30m),
            Gasto(Hoje.AddDays(1), 77m),
        ];

        var ritmo = RitmoDosGastos.Calcular(transacoes, Hoje);

        // De 28/10 a 3/11. Entrada e investimento não são gasto; o que é de antes ou de depois fica de fora.
        ritmo.UltimosSeteDias.Should().Equal(10m, 0m, 0m, 25m, 0m, 0m, 30m);
    }

    [Fact]
    public void Compara_o_gasto_do_mes_ate_hoje_com_o_mes_passado_ate_o_mesmo_dia()
    {
        Transacao[] transacoes =
        [
            Gasto(new DateOnly(2026, 10, 2), 100m),
            Gasto(new DateOnly(2026, 10, 20), 900m),
            Gasto(new DateOnly(2026, 11, 1), 50m),
            Gasto(new DateOnly(2026, 11, 3), 58m),
        ];

        // Até o dia 3: 108 agora contra 100 em outubro.
        RitmoDosGastos.Calcular(transacoes, Hoje).ContraMesPassado.Should().Be(8);
    }

    [Fact]
    public void Sem_gasto_no_mes_passado_ate_o_mesmo_dia_nao_ha_comparacao()
    {
        Transacao[] transacoes = [Gasto(new DateOnly(2026, 10, 20), 900m), Gasto(Hoje, 10m)];

        RitmoDosGastos.Calcular(transacoes, Hoje).ContraMesPassado.Should().BeNull();
    }

    [Fact]
    public void No_dia_31_o_mes_passado_mais_curto_conta_inteiro()
    {
        Transacao[] transacoes = [Gasto(new DateOnly(2026, 11, 30), 200m), Gasto(new DateOnly(2026, 12, 31), 100m)];

        RitmoDosGastos.Calcular(transacoes, new DateOnly(2026, 12, 31)).ContraMesPassado.Should().Be(-50);
    }
}
