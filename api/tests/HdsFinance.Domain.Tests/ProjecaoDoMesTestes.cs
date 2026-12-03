using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class ProjecaoDoMesTestes
{
    private static readonly DateOnly Dia10 = new(2026, 11, 10);

    [Fact]
    public void Projeta_o_ritmo_do_que_e_variavel_soma_as_recorrentes_que_faltam_e_desconta_o_investido()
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
        // Investido no mês: 2000 aplicados menos 500 resgatados. Sobra: 4000 - 462,90 - 1500.
        projecao.Should().Be(new ProjecaoDoMes(new MesDeReferencia(2026, 11), 10, 30, 112.90m, 462.90m, 150m, 4000m, 1500m, 2037.10m));
    }

    [Fact]
    public void Sem_nada_no_mes_de_hoje_nao_ha_projecao()
    {
        Transacao[] doMesPassado = [new(new DateOnly(2026, 10, 5), -100m, "Mercado", TipoDeTransacao.Comum)];

        ProjecaoDoMes.Calcular(doMesPassado, [], Dia10).Should().BeNull();
    }
}
