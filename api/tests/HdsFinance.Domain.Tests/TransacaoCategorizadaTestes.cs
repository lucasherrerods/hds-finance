using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class TransacaoCategorizadaTestes
{
    private static readonly Categorizador Categorizador = new([new RegraDeCategoria("Transporte", ["uber"])]);

    private static Transacao Em(int dia, decimal valor, string descricao, TipoDeTransacao tipo = TipoDeTransacao.Comum) =>
        new(new DateOnly(2026, 11, dia), valor, descricao, tipo);

    [Fact]
    public void Despesas_recebem_a_categoria_das_regras()
    {
        TransacaoCategorizada.De(Em(3, -30m, "Uber"), Categorizador).Categoria.Should().Be("Transporte");
    }

    [Fact]
    public void Entradas_e_movimentacoes_internas_tem_categoria_propria()
    {
        TransacaoCategorizada.De(Em(1, 3000m, "Uber reembolso"), Categorizador).Categoria
            .Should().Be(TransacaoCategorizada.CategoriaDeEntrada);
        TransacaoCategorizada.De(Em(2, -1000m, "Aplicacao", TipoDeTransacao.MovimentacaoDeInvestimento), Categorizador).Categoria
            .Should().Be(TransacaoCategorizada.CategoriaDeMovimentacaoInterna);
    }

    [Fact]
    public void So_aplicacao_e_resgate_sao_investimento_pagamento_de_fatura_e_transferencia_nao()
    {
        TransacaoCategorizada.De(Em(2, -1000m, "Aplicacao", TipoDeTransacao.MovimentacaoDeInvestimento), Categorizador).Investimento.Should().BeTrue();
        TransacaoCategorizada.De(Em(2, -800m, "Pagamento efetuado Pagamento Fatura", TipoDeTransacao.PagamentoDeFatura), Categorizador).Investimento.Should().BeFalse();
        TransacaoCategorizada.De(Em(2, -50m, "Transferencia", TipoDeTransacao.TransferenciaEntreContasProprias), Categorizador).Investimento.Should().BeFalse();
    }

    [Fact]
    public void So_o_que_veio_do_print_ou_da_fatura_aparece_como_cartao_o_aviso_do_atalho_nao()
    {
        var dia = new DateOnly(2026, 11, 3);
        var doAtalho = LancamentoRapido.Criar(dia, 30m, "Padaria Ficticia", null, "1");
        var doPrint = FaturaAberta.Comparar([], [new LinhaDaFatura(dia, "LOJA FICTICIA", -45m)], () => "2").Novas.Single();
        var daFatura = Em(3, -60m, "MERCADO FICTICIO", TipoDeTransacao.CompraNoCartao);

        TransacaoCategorizada.De(doAtalho, Categorizador).NoCartao.Should().BeFalse();
        TransacaoCategorizada.De(doPrint, Categorizador).NoCartao.Should().BeTrue();
        TransacaoCategorizada.De(daFatura, Categorizador).NoCartao.Should().BeTrue();
    }

    [Fact]
    public void A_lista_vem_da_mais_nova_para_a_mais_antiga_mantendo_a_ordem_do_arquivo_no_mesmo_dia()
    {
        var lista = TransacaoCategorizada.Listar([Em(1, -1m, "A"), Em(3, -1m, "B"), Em(3, -1m, "C"), Em(2, -1m, "D")], Categorizador);

        lista.Select(t => t.Descricao).Should().Equal("B", "C", "D", "A");
    }
}
