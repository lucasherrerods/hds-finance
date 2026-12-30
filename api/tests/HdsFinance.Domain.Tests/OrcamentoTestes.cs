using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class OrcamentoTestes
{
    private static readonly MesDeReferencia Novembro = new(2026, 11);

    [Fact]
    public void Compara_o_gasto_do_mes_de_cada_grupo_com_o_limite()
    {
        Transacao[] transacoes =
        [
            new(new DateOnly(2026, 11, 2), -450m, "Supermercado Exemplo", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 11, 3), -80m, "Restaurante Exemplo", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 11, 4), -60m, "Uber Viagem", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 10, 4), -999m, "Uber Viagem", TipoDeTransacao.Comum),
        ];
        var limites = new Dictionary<string, decimal> { ["Transporte"] = 200m, ["Alimentação"] = 500m, ["Lazer"] = 100m };

        var orcamento = Orcamento.Acompanhar(limites, transacoes, Categorizador.Padrao, Novembro);

        orcamento.Should().Equal(
            new OrcamentoDoGrupo("Alimentação", 500m, 530m, 106m, SituacaoDoOrcamento.Estourou),
            new OrcamentoDoGrupo("Transporte", 200m, 60m, 30m, SituacaoDoOrcamento.Tranquilo),
            new OrcamentoDoGrupo("Lazer", 100m, 0m, 0m, SituacaoDoOrcamento.Tranquilo));
    }

    [Fact]
    public void Soma_os_grupos_com_limite()
    {
        Orcamento.Somar(
            [
                new("Lazer", 100m, 150m, 150m, SituacaoDoOrcamento.Estourou),
                new("Transporte", 300m, 50m, 16.7m, SituacaoDoOrcamento.Tranquilo),
            ])
            .Should().Be(new OrcamentoDoGrupo("Total", 400m, 200m, 50m, SituacaoDoOrcamento.Tranquilo));
        Orcamento.Somar([]).Should().BeNull();
    }

    [Fact]
    public void Compara_o_gasto_no_cartao_com_o_limite_dele()
    {
        var limites = new Dictionary<string, decimal> { [Orcamento.Cartao] = 1000m };

        Orcamento.DoCartao(limites, new SaidasPorMeio(700m, 850m, 90m))
            .Should().Be(new OrcamentoDoGrupo("Cartão", 1000m, 850m, 85m, SituacaoDoOrcamento.Atencao));
        Orcamento.DoCartao(new Dictionary<string, decimal>(), new SaidasPorMeio(0m, 850m, 0m)).Should().BeNull();
        Orcamento.Acompanhar(limites, [], Categorizador.Padrao, Novembro).Should().BeEmpty("o limite do cartão não é de um grupo");
    }

    [Fact]
    public void Aponta_so_os_grupos_que_pioraram()
    {
        static OrcamentoDoGrupo Grupo(string nome, SituacaoDoOrcamento situacao) => new(nome, 100m, 0m, 0m, situacao);

        Orcamento.QuePioraram(
            [Grupo("Lazer", SituacaoDoOrcamento.Tranquilo), Grupo("Saúde", SituacaoDoOrcamento.Atencao), Grupo("Pets", SituacaoDoOrcamento.Estourou)],
            [Grupo("Lazer", SituacaoDoOrcamento.Estourou), Grupo("Saúde", SituacaoDoOrcamento.Atencao), Grupo("Pets", SituacaoDoOrcamento.Atencao)])
            .Select(g => g.Grupo).Should().Equal("Lazer");
    }

    [Theory]
    [InlineData(79.9, SituacaoDoOrcamento.Tranquilo)]
    [InlineData(80, SituacaoDoOrcamento.Atencao)]
    [InlineData(100, SituacaoDoOrcamento.Estourou)]
    public void A_situacao_muda_em_80_e_em_100_por_cento(double gasto, SituacaoDoOrcamento esperada)
    {
        Transacao[] transacoes = [new(new DateOnly(2026, 11, 2), -(decimal)gasto, "Uber", TipoDeTransacao.Comum)];

        Orcamento.Acompanhar(new Dictionary<string, decimal> { ["Transporte"] = 100m }, transacoes, Categorizador.Padrao, Novembro)
            .Single().Situacao.Should().Be(esperada);
    }
}
