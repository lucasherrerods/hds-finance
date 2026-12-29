using FluentAssertions;
using HdsFinance.Domain;

namespace HdsFinance.Domain.Tests;

public class RendimentosTestes
{
    private static readonly DateOnly Dia = new(2026, 12, 29);
    private static readonly IReadOnlyDictionary<string, decimal> SemCustos = new Dictionary<string, decimal>();

    private static AtivoNaB3 Acao(decimal quantidade, decimal valor) => new("EMPRESA", "ABCD3", ClasseDeInvestimento.RendaVariavel, quantidade, valor);

    private static AtivoNaB3 Cdb(string titulo, DateOnly emissao, decimal valor) =>
        new("CDB - BANCO EXEMPLO", null, ClasseDeInvestimento.RendaFixa, 1m, valor, titulo) { Emissao = emissao };

    private static NegociacaoNaB3 Negocio(int dia, decimal quantidade, decimal preco) => new(new DateOnly(2026, 12, dia), "ABCD3", quantidade, preco);

    private static TransacaoCategorizada Aplicacao(int mes, int dia, decimal valor, string descricao = "Aplicacao Cdb Exemplo Banco Inter") =>
        new(new DateOnly(2026, mes, dia), descricao, TransacaoCategorizada.CategoriaDeMovimentacaoInterna, valor);

    private static Rendimentos Calcular(AtivoNaB3[] ativos, NegociacaoNaB3[]? negocios = null, TransacaoCategorizada[]? transacoes = null,
        IReadOnlyDictionary<string, decimal>? custos = null) =>
        Rendimentos.De(new PosicaoNaB3(Dia, ativos), new CustosDaCarteira(negocios ?? [], custos ?? SemCustos), transacoes ?? []);

    [Fact]
    public void Preco_medio_pesa_as_compras_e_a_venda_nao_o_muda()
    {
        var r = Calcular([Acao(15m, 180m)], [Negocio(1, 10m, 10m), Negocio(2, 10m, 12m), Negocio(3, -5m, 20m)]);

        r.PorAtivo["ABCD3"].Should().Be(new RendimentoDoAtivo(165m, 15m, 9.1m, null, false));
    }

    [Fact]
    public void Quem_vendeu_tudo_e_comprou_de_novo_comeca_do_zero()
    {
        Calcular([Acao(10m, 90m)], [Negocio(1, 10m, 50m), Negocio(2, -10m, 60m), Negocio(3, 10m, 10m)])
            .PorAtivo["ABCD3"].Ganho.Should().Be(-10m);
    }

    [Fact]
    public void Quantidade_que_nao_bate_nao_ganha_numero()
    {
        Calcular([Acao(20m, 200m)], [Negocio(1, 10m, 10m)]).PorAtivo.Should().BeEmpty();
        Calcular([Acao(5m, 50m)], [Negocio(1, -5m, 10m), Negocio(2, 5m, 10m)]).PorAtivo.Should().BeEmpty();
    }

    [Fact]
    public void Compra_recente_que_a_posicao_ainda_nao_mostra_fica_de_fora()
    {
        Calcular([Acao(10m, 110m)], [Negocio(1, 10m, 10m), Negocio(28, 5m, 11m), Negocio(30, 5m, 11m)])
            .PorAtivo["ABCD3"].Ganho.Should().Be(10m);
    }

    [Fact]
    public void O_preco_medio_informado_vence_as_negociacoes()
    {
        Calcular([Acao(10m, 110m)], [Negocio(1, 10m, 10m)], custos: new Dictionary<string, decimal> { ["ABCD3"] = 12m })
            .PorAtivo["ABCD3"].Should().Be(new RendimentoDoAtivo(120m, -10m, -8.3m, null, true));
    }

    [Fact]
    public void Cdb_rende_sobre_a_aplicacao_do_dia_ou_do_fim_de_semana_antes()
    {
        // 28/11/2026 é sábado: a aplicação só é emitida na segunda, dia 30.
        var r = Calcular(
            [Cdb("CDB1", new DateOnly(2026, 11, 30), 1010m), Cdb("CDB2", new DateOnly(2026, 12, 1), 502m)],
            transacoes: [Aplicacao(11, 28, -600m), Aplicacao(11, 30, -400m), Aplicacao(12, 1, -500m), Aplicacao(12, 1, 300m, "Resgate Cdb Exemplo"), Aplicacao(12, 1, -900m, "Aplicacao Lci")]);

        r.PorAtivo["CDB1"].Should().Be(new RendimentoDoAtivo(1000m, 10m, 1m, new DateOnly(2026, 11, 30), false));
        r.PorAtivo["CDB2"].Ganho.Should().Be(2m);
        r.Da([.. r.PorAtivo.Keys]).Should().Be(new RendimentoDoAtivo(1500m, 12m, 0.8m, null, false));
    }

    [Fact]
    public void Emissao_depois_de_feriado_usa_a_ultima_aplicacao_que_nenhum_outro_titulo_usou()
    {
        Calcular([Cdb("CDB1", new DateOnly(2026, 12, 28), 1001m)], transacoes: [Aplicacao(12, 24, -1000m)])
            .PorAtivo["CDB1"].Ganho.Should().Be(1m);
    }

    [Fact]
    public void Dois_titulos_do_mesmo_dia_casam_pelo_tamanho_e_sem_par_ficam_sem_numero()
    {
        var emissao = new DateOnly(2026, 12, 1);
        AtivoNaB3[] titulos = [Cdb("CDB1", emissao, 201m), Cdb("CDB2", emissao, 1005m)];

        var r = Calcular(titulos, transacoes: [Aplicacao(12, 1, -1000m), Aplicacao(12, 1, -200m)]);
        r.PorAtivo["CDB1"].Ganho.Should().Be(1m);
        r.PorAtivo["CDB2"].Ganho.Should().Be(5m);

        Calcular(titulos, transacoes: [Aplicacao(12, 1, -1200m)]).PorAtivo.Should().BeEmpty();
    }

    [Fact]
    public void Rendimento_impossivel_nao_aparece()
    {
        var emissao = new DateOnly(2026, 12, 1);

        Calcular([Cdb("CDB1", emissao, 1200m)], transacoes: [Aplicacao(12, 1, -1000m)]).PorAtivo.Should().BeEmpty();
        Calcular([Cdb("CDB1", emissao, 600m)], transacoes: [Aplicacao(12, 1, -1000m)]).PorAtivo.Should().BeEmpty();
    }

    [Fact]
    public void Tesouro_usa_o_aplicado_da_b3_e_pode_ficar_negativo()
    {
        var tesouro = new AtivoNaB3("Tesouro Exemplo", null, ClasseDeInvestimento.RendaFixa, 0.5m, 90m, "BRSTN") { Aplicado = 100m };

        Calcular([tesouro]).PorAtivo["BRSTN"].Should().Be(new RendimentoDoAtivo(100m, -10m, -10m, null, false));
    }
}
