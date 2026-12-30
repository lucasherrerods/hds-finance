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
        // Livre: 4000 - 1500 investidos - 112,90 gastos - 150 pendentes = 2237,10, ou 111,86 por dia nos 20 que faltam.
        // Saldo previsto, com o investido fora: 4000 - 1500 - 462,90.
        projecao.Should().Be(new ProjecaoDoMes(new MesDeReferencia(2026, 11), 10, 30, 112.90m, 462.90m, 150m, 4000m, 1500m, 3537.10m, 2237.10m, 111.86m, 2037.10m));
        projecao!.GastoDosProximosDias.Should().Be(200m);
    }

    [Fact]
    public void Diz_quanto_do_livre_ja_foi_usado_e_quantos_dias_faltam()
    {
        // Disponível: 4000 de renda menos 1000 investidos. Usado: 600 gastos + 150 pendentes = 25%.
        var projecao = new ProjecaoDoMes(new MesDeReferencia(2026, 11), 10, 30, 600m, 0m, 150m, 4000m, 1000m, 0m, 2250m, 0m, 0m);

        projecao.DiasQueFaltam.Should().Be(20);
        projecao.PercentualDoLivreUsado.Should().Be(25);
        (projecao with { Livre = -300m }).PercentualDoLivreUsado.Should().Be(110);
        (projecao with { EntradasPrevistas = 1000m }).PercentualDoLivreUsado.Should().Be(100);
    }

    [Fact]
    public void O_limite_de_hoje_reparte_o_livre_do_comeco_do_dia_pelos_dias_que_faltam_com_hoje()
    {
        Transacao[] transacoes =
        [
            new(new DateOnly(2026, 11, 1), 3000m, "Salario", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 11, 5), -790m, "Mercado", TipoDeTransacao.Comum),
            new(Dia10, -30m, "Padaria", TipoDeTransacao.Comum),
            new(Dia10, -12m, "Cafe", TipoDeTransacao.Comum),
        ];

        var projecao = ProjecaoDoMes.Calcular(transacoes, [], Dia10)!;

        // Livre: 3000 - 832 = 2168. No começo do dia eram 2210, para 21 dias (hoje e os 20 que faltam): 105,24 por dia.
        projecao.GastoDeHoje.Should().Be(42m);
        projecao.LimiteDeHoje.Should().Be(105.24m);
        projecao.RestaHoje.Should().Be(63.24m);
        (projecao with { Livre = -500m }).LimiteDeHoje.Should().Be(0m);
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
    public void O_livre_tira_o_investido_e_o_saldo_previsto_mostra_quando_o_ritmo_passa_dele()
    {
        var historico = MesesDeCostume(gasto: 3000m, entrada: 4700m);
        Transacao[] doMes =
        [
            new(new DateOnly(2026, 11, 1), 4700m, "Salario", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 11, 2), -2500m, "Aplicacao CDB", TipoDeTransacao.MovimentacaoDeInvestimento),
            new(new DateOnly(2026, 11, 5), -1100m, "Gastos", TipoDeTransacao.Comum),
        ];

        var projecao = ProjecaoDoMes.Calcular([.. historico, .. doMes], [], Dia10)!;

        projecao.Livre.Should().Be(1100m);
        projecao.LivrePorDia.Should().Be(55m);
        // O resultado do mês continua positivo, mas o ritmo de costume passa do que está livre.
        projecao.SobraProjetada.Should().BePositive();
        projecao.SaldoProjetado.Should().Be(4700m - 2500m - projecao.GastoProjetado).And.BeNegative();
    }

    [Fact]
    public void O_costume_e_a_mediana_dos_meses_para_um_mes_fora_da_curva_nao_puxar_a_media()
    {
        Transacao[] historico =
        [
            new(new DateOnly(2026, 8, 15), -2000m, "Gastos", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 9, 15), -9000m, "Viagem", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 10, 15), -2300m, "Gastos", TipoDeTransacao.Comum),
        ];
        Transacao[] doMes = [new(new DateOnly(2026, 11, 1), -30m, "Padaria", TipoDeTransacao.Comum)];

        var projecao = ProjecaoDoMes.Calcular([.. historico, .. doMes], [], new DateOnly(2026, 11, 1))!;

        // Mediana de 2000, 2300 e 9000 = 2300, ou 76,67 por dia. O ritmo (30 por dia) pesa 1/30.
        var porDia = 30m / 30 + 29m / 30 * (2300m / 30);
        projecao.GastoProjetado.Should().Be(Math.Round(30m + porDia * 29, 2));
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
