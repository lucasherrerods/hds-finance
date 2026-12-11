using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class ResumoDoDiaTestes
{
    private static readonly DateOnly Hoje = new(2026, 12, 11);
    private static readonly Transacao Salario = new(new DateOnly(2026, 12, 1), 2100m, "Salario", TipoDeTransacao.Comum);

    private static Transacao DoAtalho(decimal valor, string id = "a") => LancamentoRapido.Criar(Hoje, valor, "Padaria", null, id);

    private static ResumoDoDia Calcular(IReadOnlyList<Transacao> transacoes, DateOnly? hoje = null, params RecorrenteDefinida[] definidas) =>
        ResumoDoDia.Calcular(transacoes, Categorizador.Padrao, definidas, hoje ?? Hoje);

    [Fact]
    public void Compara_as_compras_de_hoje_com_o_que_dava_para_gastar()
    {
        // 2100 livres no começo do dia, para hoje e os 20 dias que faltam: 100 por dia.
        Calcular([Salario, DoAtalho(40m), DoAtalho(20m, "b")]).Should().BeEquivalentTo(new ResumoDoDia(2, true, 60, []));
    }

    [Fact]
    public void Pix_ou_print_no_dia_deixa_de_ser_so_do_atalho()
    {
        var pix = new Transacao(Hoje, -10m, "Pix", TipoDeTransacao.Comum);
        var doPrint = new Transacao(Hoje, -10m, "Loja", TipoDeTransacao.CompraNoCartao, "atalho:fatura-aberta:x");

        Calcular([Salario, DoAtalho(40m), pix]).SoDoAtalho.Should().BeFalse();
        Calcular([Salario, doPrint]).SoDoAtalho.Should().BeFalse();
    }

    [Fact]
    public void Sem_renda_para_comparar_nao_ha_percentual() =>
        Calcular([DoAtalho(40m)]).PercentualDoLimite.Should().BeNull();

    [Fact]
    public void Com_o_livre_do_mes_esgotado_qualquer_compra_passa_do_limite()
    {
        var aluguel = new Transacao(new DateOnly(2026, 12, 2), -3000m, "Aluguel", TipoDeTransacao.Comum);

        Calcular([Salario, aluguel, DoAtalho(40m)]).PercentualDoLimite.Should().BeGreaterThan(100);
    }

    [Fact]
    public void Dia_sem_compra_fica_vazio() =>
        Calcular([Salario]).Should().BeEquivalentTo(new ResumoDoDia(0, false, null, []));

    [Fact]
    public void Lembra_so_a_conta_confirmada_que_cai_amanha_e_ainda_nao_foi_paga()
    {
        var paga = new Transacao(new DateOnly(2026, 12, 5), -50m, "Academia", TipoDeTransacao.Comum);

        Calcular(
            [Salario, paga],
            null,
            new RecorrenteDefinida("Internet", Valor: 100m, Dia: 12),
            new RecorrenteDefinida("Academia", Valor: 50m, Dia: 12),
            new RecorrenteDefinida("Aluguel", Valor: 900m, Dia: 13),
            new RecorrenteDefinida("Streaming", Ignorada: true, Valor: 30m, Dia: 12))
            .ContasDeAmanha.Should().Equal("Internet");
    }

    [Fact]
    public void Sugestao_sem_resposta_nao_vira_lembrete()
    {
        var sugerida = new[] { 9, 10, 11 }.Select(m => new Transacao(new DateOnly(2026, m, 12), -100m, "Internet", TipoDeTransacao.Comum)).ToList();

        Calcular(sugerida).ContasDeAmanha.Should().BeEmpty();
        Calcular(sugerida, null, new RecorrenteDefinida("Internet")).ContasDeAmanha.Should().Equal("Internet");
    }

    [Fact]
    public void Na_virada_do_mes_vale_o_mes_de_amanha_e_o_dia_31_cai_no_ultimo_dia()
    {
        var pagaEmDezembro = new Transacao(new DateOnly(2026, 12, 1), -100m, "Internet", TipoDeTransacao.Comum);

        Calcular([pagaEmDezembro], new DateOnly(2026, 12, 31), new RecorrenteDefinida("Internet", Valor: 100m, Dia: 1))
            .ContasDeAmanha.Should().Equal("Internet");
        Calcular([], new DateOnly(2026, 11, 29), new RecorrenteDefinida("Aluguel", Valor: 900m, Dia: 31))
            .ContasDeAmanha.Should().Equal("Aluguel");
    }
}
