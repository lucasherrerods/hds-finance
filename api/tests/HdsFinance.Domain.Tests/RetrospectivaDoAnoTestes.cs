using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class RetrospectivaDoAnoTestes
{
    private static Transacao Gasto(int ano, int mes, int dia, decimal valor, string descricao) =>
        new(new DateOnly(ano, mes, dia), -valor, descricao, TipoDeTransacao.Comum);

    private static Transacao Salario(int ano, int mes, decimal valor = 5000m) =>
        new(new DateOnly(ano, mes, 5), valor, "Salario Empresa Exemplo", TipoDeTransacao.Comum);

    private static IReadOnlyList<RetrospectivaDoAno> Calcular(params Transacao[] transacoes)
    {
        var categorizadas = TransacaoCategorizada.Listar(transacoes, Categorizador.Padrao);
        return RetrospectivaDoAno.PorAno(ResumoMensal.PorMes(transacoes), categorizadas);
    }

    [Fact]
    public void Soma_o_ano_e_acha_o_mes_mais_caro_e_o_mais_economico()
    {
        var anos = Calcular(
            Salario(2026, 1), Gasto(2026, 1, 10, 1000m, "Supermercado Exemplo"),
            Salario(2026, 2), Gasto(2026, 2, 10, 3000m, "Supermercado Exemplo"),
            Salario(2026, 3), Gasto(2026, 3, 10, 2000m, "Farmacia Exemplo"));

        var ano = anos.Should().ContainSingle().Subject;
        ano.Ano.Should().Be(2026);
        ano.Meses.Should().Be(3);
        ano.Entradas.Should().Be(15000m);
        ano.Saidas.Should().Be(6000m);
        ano.Sobra.Should().Be(9000m);
        ano.PercentualGuardado.Should().Be(60);
        ano.MesMaisCaro.Should().Be(new ValorNoMes(new MesDeReferencia(2026, 2), 3000m));
        ano.MesMaisEconomico.Should().Be(new ValorNoMes(new MesDeReferencia(2026, 1), 1000m));
        ano.Categorias[0].Should().Be(new GastoPorCategoria("Supermercado", 4000m));
    }

    [Fact]
    public void Acha_o_maior_gasto_o_lugar_mais_frequente_e_o_dia_da_semana()
    {
        var ano = Calcular(
            Salario(2026, 1),
            Gasto(2026, 1, 3, 20m, "Padaria Exemplo"), Gasto(2026, 1, 10, 25m, "Padaria Exemplo"), Gasto(2026, 1, 17, 18m, "PADARIA EXEMPLO"),
            Gasto(2026, 1, 20, 900m, "Loja Exemplo")).Single();

        ano.MaiorGasto!.Descricao.Should().Be("Loja Exemplo");
        ano.MaiorGasto.Valor.Should().Be(-900m);
        ano.LugarMaisFrequente.Should().Be(new LugarFrequente("PADARIA EXEMPLO", 3, 63m));
        ano.DiaDaSemanaQueMaisGasta.Should().Be(DayOfWeek.Tuesday);
    }

    [Fact]
    public void Separa_cada_ano_do_mais_recente_para_o_mais_antigo()
    {
        var anos = Calcular(Salario(2025, 12), Gasto(2025, 12, 1, 100m, "Loja"), Salario(2026, 1), Gasto(2026, 1, 1, 100m, "Loja"));

        anos.Select(a => a.Ano).Should().Equal(2026, 2025);
    }

    [Fact]
    public void Sem_entradas_nao_ha_percentual_guardado()
    {
        Calcular(Gasto(2026, 1, 1, 100m, "Loja")).Single().PercentualGuardado.Should().BeNull();
    }
}
