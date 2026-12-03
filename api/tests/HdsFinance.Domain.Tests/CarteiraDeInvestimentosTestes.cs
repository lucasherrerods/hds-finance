using FluentAssertions;
using HdsFinance.Domain;

namespace HdsFinance.Domain.Tests;

public class CarteiraDeInvestimentosTestes
{
    private static TransacaoCategorizada Movimento(int mes, int dia, string descricao, decimal valor) =>
        new(new DateOnly(2026, mes, dia), descricao, TransacaoCategorizada.CategoriaDeMovimentacaoInterna, valor);

    private static TransacaoCategorizada Entrada(int mes, int dia, string descricao, decimal valor) =>
        new(new DateOnly(2026, mes, dia), descricao, TransacaoCategorizada.CategoriaDeEntrada, valor);

    [Fact]
    public void Separa_cada_produto_de_renda_fixa_pelo_nome_e_a_bolsa_como_renda_variavel()
    {
        var carteira = CarteiraDeInvestimentos.De(
        [
            Movimento(10, 1, "Aplicação Cdb Exemplo Banco Inter S A", -1000m),
            Movimento(10, 5, "Resgate Cdb Exemplo Banco Inter S A", 200m),
            Movimento(10, 8, "Aplicação Cdb Reserva Banco Inter S A", -300m),
            Movimento(10, 9, "Débito B3 Nota Bov 08/10/2026", -450m),
        ]);

        carteira.Produtos.Should().BeEquivalentTo(
        [
            new ProdutoNaCarteira("Cdb Exemplo", ClasseDeInvestimento.RendaFixa, 800m),
            new ProdutoNaCarteira("Bolsa (B3)", ClasseDeInvestimento.RendaVariavel, 450m),
            new ProdutoNaCarteira("Cdb Reserva", ClasseDeInvestimento.RendaFixa, 300m),
        ], o => o.WithStrictOrdering());
    }

    [Fact]
    public void Transferencia_e_pagamento_de_fatura_nao_sao_investimento()
    {
        var carteira = CarteiraDeInvestimentos.De(
        [
            Movimento(10, 3, "Pagamento efetuado Pagamento Fatura", -500m),
            Movimento(10, 4, "Transferência entre contas", -50m),
        ]);

        carteira.Produtos.Should().BeEmpty();
    }

    [Fact]
    public void Transacao_oculta_ou_com_outra_categoria_fica_fora()
    {
        var carteira = CarteiraDeInvestimentos.De(
        [
            Movimento(10, 1, "Aplicação Cdb Exemplo", -1000m) with { Oculta = true },
            new TransacaoCategorizada(new DateOnly(2026, 10, 2), "Aplicação Cdb Exemplo", "Compras", -100m),
        ]);

        carteira.Produtos.Should().BeEmpty();
    }

    [Fact]
    public void A_evolucao_acumula_cada_classe_ate_o_fim_de_cada_mes()
    {
        var carteira = CarteiraDeInvestimentos.De(
        [
            Movimento(9, 1, "Aplicação Cdb Exemplo", -1000m),
            Movimento(10, 2, "Débito B3 Nota Bov", -400m),
            Movimento(11, 3, "Resgate Cdb Exemplo", 250m),
        ]);

        carteira.PorMes.Should().Equal(
            new ClassesNoMes(new MesDeReferencia(2026, 9), 1000m, 0m),
            new ClassesNoMes(new MesDeReferencia(2026, 10), 1000m, 400m),
            new ClassesNoMes(new MesDeReferencia(2026, 11), 750m, 400m));
    }

    [Fact]
    public void Proventos_da_b3_vem_com_data_e_ativo_em_ordem_de_data()
    {
        var carteira = CarteiraDeInvestimentos.De(
        [
            Entrada(11, 9, "Crédito Evento B3 * Prov * Rendimento 30 Abcd11", 2.5m),
            Entrada(11, 16, "Crédito Evento B3 * Prov * Rendimento 60 Wxyz11", 5.7m),
            Entrada(11, 20, "Crédito Evento B3 * Prov * Rendimento 30 Abcd11", 2.5m),
            Entrada(11, 3, "Crédito Evento B3 * Prov * Juros S/capital 5 Efgh4", 0.08m),
            Entrada(11, 1, "Pix recebido Empresa Exemplo", 3000m),
        ]);

        carteira.Proventos.Should().Equal(
            new ProventoRecebido(new DateOnly(2026, 11, 3), "EFGH4", 0.08m),
            new ProventoRecebido(new DateOnly(2026, 11, 9), "ABCD11", 2.5m),
            new ProventoRecebido(new DateOnly(2026, 11, 16), "WXYZ11", 5.7m),
            new ProventoRecebido(new DateOnly(2026, 11, 20), "ABCD11", 2.5m));
        carteira.TotalDeProventos.Should().Be(10.78m);
    }

    [Fact]
    public void Provento_oculto_nao_entra()
    {
        var carteira = CarteiraDeInvestimentos.De(
            [Entrada(11, 9, "Crédito Evento B3 * Prov * Rendimento 30 Abcd11", 2.5m) with { Oculta = true }]);

        carteira.Proventos.Should().BeEmpty();
    }
}
