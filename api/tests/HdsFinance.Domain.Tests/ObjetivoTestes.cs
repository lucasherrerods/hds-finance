using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class ObjetivoTestes
{
    private static readonly DateOnly Hoje = new(2026, 12, 23);

    private static Objetivo Viagem(decimal guardado = 9000m, DateOnly? prazo = null, decimal? porMes = null) =>
        new(1, "Viagem", 12000m, guardado, prazo, porMes);

    [Fact]
    public void Com_plano_que_da_tempo_chega_no_prazo()
    {
        var andamento = Viagem(prazo: new DateOnly(2027, 7, 1), porMes: 500m).Andamento(Hoje);

        andamento.Should().Be(new AndamentoDoObjetivo(428.58m, true, new DateOnly(2027, 6, 1), false));
    }

    [Fact]
    public void Com_plano_curto_diz_quanto_seria_preciso() =>
        Viagem(prazo: new DateOnly(2027, 2, 1), porMes: 500m).Andamento(Hoje)
            .Should().Be(new AndamentoDoObjetivo(1500m, false, new DateOnly(2027, 6, 1), false));

    [Fact]
    public void Prazo_neste_mes_pede_tudo_de_uma_vez() =>
        Viagem(prazo: new DateOnly(2026, 12, 31)).Andamento(Hoje).PorMesNecessario.Should().Be(3000m);

    [Fact]
    public void O_guardado_vem_dos_titulos_vinculados_e_o_por_mes_da_parte_da_renda_fixa()
    {
        var posicao = new PosicaoNaB3(Hoje,
        [
            new AtivoNaB3("CDB", null, ClasseDeInvestimento.RendaFixa, 1m, 1000m, "CDB1"),
            new AtivoNaB3("CDB", null, ClasseDeInvestimento.RendaFixa, 1m, 500m, "CDB2"),
            new AtivoNaB3("CDB", null, ClasseDeInvestimento.RendaFixa, 1m, 70m, "CDB3"),
        ]);
        var objetivo = Viagem(300m, porMes: 10m) with { Titulos = ["CDB1", "CDB2", "RESGATADO"], PercentualDaRendaFixa = 40 };

        var atual = objetivo.Atualizado(posicao, 750m);

        (atual.Guardado, atual.PorMes).Should().Be((1500m, 300m));
        var semDados = objetivo.Atualizado(null, null);
        (semDados.Guardado, semDados.PorMes).Should().Be((300m, 10m));
        Viagem(300m).Atualizado(posicao, 750m).Guardado.Should().Be(300m);
    }

    [Fact]
    public void Prazo_que_passou_fica_vencido_sem_conta_por_mes() =>
        Viagem(prazo: new DateOnly(2026, 11, 1)).Andamento(Hoje).Should().Be(new AndamentoDoObjetivo(null, null, null, true));

    [Fact]
    public void Sem_prazo_nem_plano_nao_ha_previsao() =>
        Viagem().Andamento(Hoje).Should().Be(new AndamentoDoObjetivo(null, null, null, false));

    [Fact]
    public void Plano_minusculo_nao_estoura_a_data() =>
        Viagem(porMes: 0.01m).Andamento(Hoje).Previsao.Should().BeNull();

    [Theory]
    [InlineData(11999.99, 99, false)]
    [InlineData(12000, 100, true)]
    [InlineData(15000, 100, true)]
    public void So_e_realizado_com_a_meta_inteira(double guardado, int percentual, bool realizado)
    {
        var objetivo = Viagem((decimal)guardado);

        objetivo.Percentual.Should().Be(percentual);
        objetivo.Realizado.Should().Be(realizado);
        objetivo.Falta.Should().BeGreaterThanOrEqualTo(0);
    }
}
