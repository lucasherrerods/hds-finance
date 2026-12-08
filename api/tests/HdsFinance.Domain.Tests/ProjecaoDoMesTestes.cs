using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class ProjecaoDoMesTestes
{
    private static readonly DateOnly Dia10 = new(2026, 11, 10);

    [Fact]
    public void Sem_historico_projeta_o_ritmo_do_que_e_variavel_e_soma_as_recorrentes_que_faltam()
    {
        Transacao[] transacoes =
        [
            new(new DateOnly(2026, 11, 1), 4000m, "Salario", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 11, 5), -100m, "Mercado", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 11, 9), -12.90m, "EBN SPOTIFY", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 11, 3), -2000m, "Aplicacao CDB", TipoDeTransacao.MovimentacaoDeInvestimento),
            new(new DateOnly(2026, 11, 4), 500m, "Resgate CDB", TipoDeTransacao.MovimentacaoDeInvestimento),
            new(new DateOnly(2026, 11, 6), -50m, "Transferencia entre contas", TipoDeTransacao.TransferenciaEntreContasProprias),
        ];
        Recorrente[] recorrentes =
        [
            new("EBN SPOTIFY", "Streaming de música", 12.90m, 9, SituacaoDaRecorrente.Paga, 12.90m),
            new("Pix enviado Fabio", "Sem categoria", 150m, 20, SituacaoDaRecorrente.Pendente, null),
        ];

        var projecao = ProjecaoDoMes.Calcular(transacoes, recorrentes, Dia10);

        // 100 variáveis em 10 dias = 10 por dia; faltam 20 dias. 112,90 + 200 + 150 pendentes.
        // Investido no mês: 2000 aplicados menos 500 resgatados. Ele não é gasto: a sobra é 4000 - 462,90.
        projecao.Should().Be(new ProjecaoDoMes(new MesDeReferencia(2026, 11), 10, 30, 112.90m, 462.90m, 150m, 4000m, 1500m, 3537.10m));
    }

    [Fact]
    public void No_comeco_do_mes_um_gasto_grande_nao_e_multiplicado_pelo_mes_inteiro()
    {
        // Nos três meses anteriores, 3000 de gasto por mês: 100 por dia.
        var historico = MesesDeCostume(gasto: 3000m, entrada: 5000m);
        // No dia 3 de novembro saiu uma compra de 1500: no ritmo puro, seriam 500 por dia.
        Transacao[] doMes = [new(new DateOnly(2026, 11, 3), -1500m, "Notebook", TipoDeTransacao.Comum)];

        var projecao = ProjecaoDoMes.Calcular([.. historico, .. doMes], [], new DateOnly(2026, 11, 3))!;

        // O ritmo do mês pesa 3/30 e o costume, 27/30: 0,1 x 500 + 0,9 x 100 = 140 por dia nos 27 dias que faltam.
        projecao.GastoProjetado.Should().Be(1500m + 140m * 27);
    }

    [Fact]
    public void A_renda_prevista_e_a_de_costume_enquanto_o_salario_nao_entrou()
    {
        var historico = MesesDeCostume(gasto: 3000m, entrada: 5000m);
        Transacao[] doMes = [new(new DateOnly(2026, 11, 2), -100m, "Mercado", TipoDeTransacao.Comum)];

        var projecao = ProjecaoDoMes.Calcular([.. historico, .. doMes], [], new DateOnly(2026, 11, 2))!;

        projecao.EntradasPrevistas.Should().Be(5000m);
        projecao.SobraProjetada.Should().Be(5000m - projecao.GastoProjetado);
    }

    [Fact]
    public void Quando_ja_entrou_mais_que_o_costume_vale_o_que_entrou()
    {
        var historico = MesesDeCostume(gasto: 3000m, entrada: 5000m);
        Transacao[] doMes = [new(new DateOnly(2026, 11, 1), 6200m, "Salario e bonus", TipoDeTransacao.Comum)];

        var projecao = ProjecaoDoMes.Calcular([.. historico, .. doMes], [], Dia10)!;

        projecao.EntradasPrevistas.Should().Be(6200m);
    }

    [Fact]
    public void Sem_nada_no_mes_de_hoje_nao_ha_projecao()
    {
        Transacao[] doMesPassado = [new(new DateOnly(2026, 10, 5), -100m, "Mercado", TipoDeTransacao.Comum)];

        ProjecaoDoMes.Calcular(doMesPassado, [], Dia10).Should().BeNull();
    }

    private static Transacao[] MesesDeCostume(decimal gasto, decimal entrada) =>
        [
            .. new[] { 8, 9, 10 }.SelectMany(mes => new Transacao[]
            {
                new(new DateOnly(2026, mes, 5), entrada, "Salario", TipoDeTransacao.Comum),
                new(new DateOnly(2026, mes, 15), -gasto, "Gastos do mes", TipoDeTransacao.Comum),
            }),
        ];
}
