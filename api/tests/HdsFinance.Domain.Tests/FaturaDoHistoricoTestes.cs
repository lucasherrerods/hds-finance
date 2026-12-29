using FluentAssertions;
using HdsFinance.Domain;

namespace HdsFinance.Domain.Tests;

public class FaturaDoHistoricoTestes
{
    private static Fatura Montar(DateOnly vencimento, decimal total, params LinhaDaFatura[] extras) => new(vencimento, total, 0m, 0m, total,
        [new CartaoDaFatura(total, [new LinhaDaFatura(vencimento.AddDays(-20), "LOJA", -total), .. extras])]);

    private static readonly Fatura Outubro = Montar(new DateOnly(2026, 10, 2), 100m);
    private static readonly Fatura Novembro = Montar(new DateOnly(2026, 11, 2), 50m, new LinhaDaFatura(new DateOnly(2026, 10, 3), "PAGTO", 60m));

    private static IReadOnlyList<FaturaDoHistorico> Listar(params IEnumerable<Transacao> transacoes) =>
        FaturaDoHistorico.Listar(transacoes, Categorizador.Padrao);

    [Fact]
    public void Agrupa_as_compras_por_fatura_da_mais_nova_para_a_mais_antiga()
    {
        var faturas = Listar([.. Outubro.ParaTransacoes(), .. Novembro.ParaTransacoes()]);

        faturas.Select(f => (f.Vencimento, f.Total, f.Gasto)).Should().Equal(
            (new DateOnly(2026, 11, 2), 50m, 50m), (new DateOnly(2026, 10, 2), 100m, 100m));
        faturas[0].Compras.Should().ContainSingle().Which.Descricao.Should().Be("LOJA");
    }

    [Fact]
    public void Fica_paga_quando_o_pagamento_esta_no_extrato()
    {
        var pagamento = new Transacao(new DateOnly(2026, 10, 2), -100m, "Fatura", TipoDeTransacao.Comum);

        Listar([pagamento, .. Outubro.ParaTransacoes()]).Single().Paga.Should().BeTrue();
        Listar(Outubro.ParaTransacoes()).Single().Paga.Should().BeFalse();
    }

    [Fact]
    public void Paga_em_partes_e_reconhecida_pela_fatura_seguinte()
    {
        var seguinte = Montar(new DateOnly(2026, 11, 2), 50m,
            new LinhaDaFatura(new DateOnly(2026, 10, 2), "PAGTO", 60m), new LinhaDaFatura(new DateOnly(2026, 10, 5), "PAGTO", 40m));
        Transacao Pago(int dia, decimal valor) => new(new DateOnly(2026, 10, dia), -valor, "Pix", TipoDeTransacao.Comum);

        Listar([Pago(2, 60m), Pago(5, 40m), .. Outubro.ParaTransacoes(), .. seguinte.ParaTransacoes()])[1].Paga.Should().BeTrue();
        Listar([Pago(2, 60m), .. Outubro.ParaTransacoes(), .. seguinte.ParaTransacoes()])[1].Paga.Should().BeFalse();
    }

    [Fact]
    public void Compra_oculta_aparece_mas_nao_soma()
    {
        var transacoes = Outubro.ParaTransacoes().Select(t => t with { Oculta = t.Tipo == TipoDeTransacao.CompraNoCartao });

        var fatura = Listar(transacoes).Single();

        fatura.Gasto.Should().Be(0m);
        fatura.Compras.Should().ContainSingle().Which.Oculta.Should().BeTrue();
    }

    [Fact]
    public void Soma_os_gastos_por_categoria_sem_as_ocultas()
    {
        var fatura = Montar(new DateOnly(2026, 11, 2), 130m,
            new LinhaDaFatura(new DateOnly(2026, 10, 3), "UBER VIAGEM", -30m), new LinhaDaFatura(new DateOnly(2026, 10, 4), "ESTORNO UBER", 10m));
        var transacoes = fatura.ParaTransacoes().ToList();

        Listar(transacoes).Single().GastosPorCategoria.Should().Equal(
            new GastoPorCategoria("Lojas", 130m), new GastoPorCategoria("Táxi e transporte privado urbano", 20m));
        Listar(transacoes.Select(t => t with { Oculta = t.Descricao == "LOJA" })).Single().GastosPorCategoria.Should().Equal(
            new GastoPorCategoria("Táxi e transporte privado urbano", 20m));
    }

    [Fact]
    public void Sem_fatura_a_lista_e_vazia()
    {
        Listar([new Transacao(new DateOnly(2026, 10, 2), -1m, "Loja", TipoDeTransacao.Comum)]).Should().BeEmpty();
    }

    [Theory]
    [InlineData("LOJA (Parcela 03 de 12)")]
    [InlineData("LOJA (Parcela 03/12)")]
    public void Parcela_vale_nos_dois_jeitos_de_escrever(string descricao)
    {
        var fatura = new Fatura(new DateOnly(2026, 11, 2), 10m, 0m, 0m, 10m,
            [new CartaoDaFatura(10m, [new LinhaDaFatura(new DateOnly(2026, 7, 9), descricao, -10m)])]);

        fatura.ParaTransacoes()[0].Data.Should().Be(new DateOnly(2026, 9, 9));
    }

    private static Transacao DoPrint(DateOnly data, decimal valor, string id = "1") =>
        new(data, valor, "LOJA DO PRINT", TipoDeTransacao.CompraNoCartao, "atalho:fatura-aberta:" + id);

    [Fact]
    public void Compras_dos_prints_formam_a_fatura_aberta_ainda_nao_paga()
    {
        var faturas = Listar([.. Outubro.ParaTransacoes(), DoPrint(new DateOnly(2026, 10, 10), -30m), DoPrint(new DateOnly(2026, 10, 12), -20m, "2")]);

        var aberta = faturas[0];
        aberta.Aberta.Should().BeTrue();
        aberta.Paga.Should().BeFalse();
        aberta.Total.Should().BeNull();
        aberta.Gasto.Should().Be(50m);
        aberta.Vencimento.Should().Be(new DateOnly(2026, 11, 2));
        aberta.Compras.Should().HaveCount(2).And.OnlyContain(c => c.NoCartao);
        faturas[1].Aberta.Should().BeFalse();
    }

    [Fact]
    public void Aberta_vence_no_mes_seguinte_mesmo_quando_a_fechada_ainda_nao_venceu()
    {
        var faturas = Listar([.. Outubro.ParaTransacoes(), DoPrint(new DateOnly(2026, 9, 29), -30m)]);

        faturas.Select(f => f.Vencimento).Should().Equal(new DateOnly(2026, 11, 2), new DateOnly(2026, 10, 2));
        faturas[0].Aberta.Should().BeTrue();
    }

    [Fact]
    public void Sem_fatura_fechada_o_vencimento_previsto_e_o_mes_seguinte_a_ultima_compra()
    {
        Listar(DoPrint(new DateOnly(2026, 10, 10), -30m)).Single().Vencimento.Should().Be(new DateOnly(2026, 11, 10));
    }

    [Fact]
    public void Compra_do_print_que_a_fatura_fechada_confirmou_nao_fica_na_aberta()
    {
        var faturas = Listar([.. Outubro.ParaTransacoes(), DoPrint(new DateOnly(2026, 9, 12), -100m)]);

        faturas.Should().ContainSingle().Which.Aberta.Should().BeFalse();
    }

    [Fact]
    public void Aviso_do_atalho_nao_entra_na_fatura_aberta()
    {
        var atalho = new Transacao(new DateOnly(2026, 10, 10), -30m, "LOJA", TipoDeTransacao.CompraNoCartao, "atalho:1");

        Listar(atalho).Should().BeEmpty();
    }
}
