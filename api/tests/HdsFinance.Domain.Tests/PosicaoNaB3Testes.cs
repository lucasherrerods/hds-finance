using FluentAssertions;
using HdsFinance.Domain;

namespace HdsFinance.Domain.Tests;

public class PosicaoNaB3Testes
{
    private static readonly DateOnly Dia = new(2026, 12, 29);
    private static readonly CarteiraDeInvestimentos DoExtrato = new(
        [
            new ProdutoNaCarteira("Cdb Exemplo", ClasseDeInvestimento.RendaFixa, 800m),
            new ProdutoNaCarteira("Lci Exemplo", ClasseDeInvestimento.RendaFixa, 300m),
            new ProdutoNaCarteira("Cdb Antigo", ClasseDeInvestimento.RendaFixa, -12m),
            new ProdutoNaCarteira(CarteiraDeInvestimentos.NomeDaBolsa, ClasseDeInvestimento.RendaVariavel, 450m),
        ], [], []);

    [Fact]
    public void O_que_a_b3_traz_sai_do_extrato_e_o_resto_continua_pelo_aplicado()
    {
        var valor = ValorDaCarteira.Juntar(
            new PosicaoNaB3(Dia,
            [
                new AtivoNaB3("EMPRESA", "ABCD3", ClasseDeInvestimento.RendaVariavel, 10m, 500m),
                new AtivoNaB3("CDB - CDB000 - BANCO", null, ClasseDeInvestimento.RendaFixa, 1m, 850m),
            ]), DoExtrato);

        valor.Ativos.Select(a => a.Valor).Should().Equal(850m, 500m);
        valor.SoNoExtrato.Select(p => p.Nome).Should().Equal("Lci Exemplo");
        (valor.RendaFixa, valor.RendaVariavel, valor.Total).Should().Be((1150m, 500m, 1650m));
    }

    [Fact]
    public void Posicao_so_de_renda_fixa_nao_apaga_a_bolsa_do_extrato()
    {
        var valor = ValorDaCarteira.Juntar(
            new PosicaoNaB3(Dia, [new AtivoNaB3("Tesouro Selic 2031", null, ClasseDeInvestimento.RendaFixa, 1m, 100m)]), DoExtrato);

        valor.RendaVariavel.Should().Be(450m);
        valor.RendaFixa.Should().Be(1200m);
    }
}
