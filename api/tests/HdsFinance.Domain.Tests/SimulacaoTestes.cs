using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class SimulacaoTestes
{
    private static readonly MesDeReferencia Dezembro = new(2026, 12);

    private static ResumoMensal Mes(int mes, decimal entradas, decimal saidas) => new(new MesDeReferencia(2026, mes), null, entradas, saidas, 0m);

    private static readonly IReadOnlyList<ResumoMensal> Historico = [Mes(8, 5000m, 4500m), Mes(9, 5000m, 4000m), Mes(10, 5000m, 4200m), Mes(11, 5000m, 4100m)];

    [Fact]
    public void Sem_mudanca_o_simulado_segue_a_sobra_de_costume()
    {
        var simulacao = Simulacao.Projetar(Historico, new Cenario(0m, 0m, 0m, 0), Dezembro, quantos: 3)!;

        simulacao.SobraDeCostume.Should().Be(900m);
        simulacao.Pontos.Select(p => p.Atual).Should().Equal(900m, 1800m, 2700m);
        simulacao.Pontos.Select(p => p.Simulado).Should().Equal(900m, 1800m, 2700m);
        simulacao.Pontos[0].Mes.Should().Be(Dezembro);
    }

    [Fact]
    public void Corte_soma_todo_mes_e_compra_a_vista_sai_no_primeiro()
    {
        var simulacao = Simulacao.Projetar(Historico, new Cenario(100m, 2000m, 0m, 0), Dezembro, quantos: 3)!;

        simulacao.Pontos.Select(p => p.Simulado).Should().Equal(-1000m, 0m, 1000m);
    }

    [Fact]
    public void Compra_parcelada_sai_uma_parcela_por_mes()
    {
        var simulacao = Simulacao.Projetar(Historico, new Cenario(0m, 0m, 1200m, 2), Dezembro, quantos: 3)!;

        simulacao.Pontos.Select(p => p.Simulado).Should().Equal(300m, 600m, 1500m);
    }

    [Fact]
    public void Ignora_o_mes_em_andamento_ao_calcular_o_costume()
    {
        var comDezembro = Historico.Append(Mes(12, 0m, 3000m)).ToList();

        Simulacao.Projetar(comDezembro, new Cenario(0m, 0m, 0m, 0), Dezembro)!.SobraDeCostume.Should().Be(900m);
    }

    [Fact]
    public void Sem_meses_anteriores_nao_ha_o_que_simular()
    {
        Simulacao.Projetar([], new Cenario(0m, 0m, 0m, 0), Dezembro).Should().BeNull();
    }
}
