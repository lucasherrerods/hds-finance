using FluentAssertions;
using HdsFinance.Domain;

namespace HdsFinance.Domain.Tests;

public class DivisaoDoAporteTestes
{
    private static readonly AtivoParaAporte Acao = new("ABCD3", "EMPRESA", "ABCD3", ClasseDeInvestimento.RendaVariavel, 1800m, 40m, true);
    private static readonly AtivoParaAporte Fundo = new("EFGH11", "FUNDO", "EFGH11", ClasseDeInvestimento.RendaVariavel, 3200m, 10m, true);
    private static readonly AtivoParaAporte RendaFixa = new(AtivoParaAporte.RendaFixa, "Renda fixa", null, ClasseDeInvestimento.RendaFixa, 5000m, null, false);
    private static readonly AtivoParaAporte[] Carteira = [Acao, Fundo, RendaFixa];
    private static readonly Dictionary<string, decimal> Metas = new() { ["ABCD3"] = 20m, ["EFGH11"] = 30m };

    private static Dictionary<string, decimal> Compras(DivisaoDoAporte divisao) => divisao.Compras.ToDictionary(c => c.Ativo.Chave, c => c.Compra);

    [Fact]
    public void Divide_pelo_que_falta_para_a_meta_em_cotas_inteiras_e_a_renda_fixa_fica_com_o_resto_das_metas()
    {
        var divisao = DivisaoDoAporte.Dividir(Carteira, Metas, 1500m);

        Compras(divisao).Should().Equal(new Dictionary<string, decimal> { ["ABCD3"] = 480m, ["EFGH11"] = 250m, [AtivoParaAporte.RendaFixa] = 750m });
        divisao.Compras[0].Should().Match<CompraPlanejada>(c => c.Quantidade == 12 && c.PercentualHoje == 18m && c.Meta == 20m && c.PercentualDepois == 19.9m);
        divisao.Compras[2].Meta.Should().Be(50m);
        divisao.Sobra.Should().Be(20m);
    }

    [Fact]
    public void Quem_ja_passou_da_meta_nao_recebe_e_o_aporte_inteiro_vai_para_os_outros()
    {
        var divisao = DivisaoDoAporte.Dividir([Acao with { Valor = 9000m }, Fundo, RendaFixa], Metas, 1000m);

        Compras(divisao)["ABCD3"].Should().Be(0m);
        divisao.Compras.Sum(c => c.Compra).Should().Be(1000m);
    }

    [Fact]
    public void O_que_a_pessoa_travou_fica_e_o_resto_e_dividido_de_novo()
    {
        var divisao = DivisaoDoAporte.Dividir(Carteira, Metas, 1500m, new Dictionary<string, decimal> { ["ABCD3"] = 0m, [AtivoParaAporte.RendaFixa] = 300m });

        Compras(divisao).Should().Equal(new Dictionary<string, decimal> { ["ABCD3"] = 0m, ["EFGH11"] = 1200m, [AtivoParaAporte.RendaFixa] = 300m });
        divisao.Compras.Select(c => c.Travado).Should().Equal(true, false, true);
        divisao.Sobra.Should().Be(0m);
    }

    [Fact]
    public void Travar_mais_do_que_o_aporte_deixa_a_sobra_negativa_e_os_outros_sem_nada()
    {
        var divisao = DivisaoDoAporte.Dividir(Carteira, Metas, 100m, new Dictionary<string, decimal> { ["ABCD3"] = 5m });

        divisao.Sobra.Should().Be(-100m);
        divisao.Compras.Skip(1).Should().OnlyContain(c => c.Compra == 0m);
    }

    [Fact]
    public void Ativo_sem_preco_nao_e_comprado()
    {
        var divisao = DivisaoDoAporte.Dividir([Acao with { Preco = null }, RendaFixa], Metas, 500m);

        Compras(divisao).Should().Equal(new Dictionary<string, decimal> { ["ABCD3"] = 0m, [AtivoParaAporte.RendaFixa] = 500m });
    }

    [Fact]
    public void Nunca_passa_do_aporte_nem_compra_cota_quebrada()
    {
        for (var aporte = 1m; aporte < 3000m; aporte += 37.13m)
        {
            var divisao = DivisaoDoAporte.Dividir(Carteira, Metas, aporte);

            divisao.Sobra.Should().BeGreaterThanOrEqualTo(0m);
            divisao.Compras.Sum(c => c.Compra).Should().Be(aporte - divisao.Sobra);
            divisao.Compras.Where(c => c.Ativo.Preco is not null).Should().OnlyContain(c => c.Quantidade == Math.Floor(c.Quantidade));
        }
    }

    [Fact]
    public void As_metas_de_partida_sao_as_porcentagens_de_hoje_e_direito_de_subscricao_quase_sem_valor_fica_em_zero()
    {
        var direito = new AtivoParaAporte("EFGH12", "DIREITO", "EFGH12", ClasseDeInvestimento.RendaVariavel, 0.20m, 0.02m, false);

        DivisaoDoAporte.MetasDeHoje([.. Carteira, direito]).Should().Equal(new Dictionary<string, decimal> { ["ABCD3"] = 17.9m, ["EFGH11"] = 31.9m, ["EFGH12"] = 0m });
    }

    [Fact]
    public void A_carteira_usa_a_cotacao_e_sem_ela_o_preco_do_arquivo_e_junta_a_renda_fixa()
    {
        var valor = new ValorDaCarteira(new DateOnly(2026, 12, 29),
            [
                new AtivoNaB3("EMPRESA", "ABCD3", ClasseDeInvestimento.RendaVariavel, 10m, 380m),
                new AtivoNaB3("FUNDO", "EFGH11", ClasseDeInvestimento.RendaVariavel, 20m, 200m),
                new AtivoNaB3("CDB", null, ClasseDeInvestimento.RendaFixa, 1m, 1000m, "CDB1"),
                new AtivoNaB3("CDB", null, ClasseDeInvestimento.RendaFixa, 1m, 500m, "CDB2"),
            ],
            [new ProdutoNaCarteira("LCI", ClasseDeInvestimento.RendaFixa, 100m)]);

        AtivoParaAporte.De(valor, new Dictionary<string, decimal> { ["ABCD3"] = 40m }).Should().Equal(
            new AtivoParaAporte("ABCD3", "EMPRESA", "ABCD3", ClasseDeInvestimento.RendaVariavel, 400m, 40m, true),
            new AtivoParaAporte("EFGH11", "FUNDO", "EFGH11", ClasseDeInvestimento.RendaVariavel, 200m, 10m, false),
            new AtivoParaAporte(AtivoParaAporte.RendaFixa, "Renda fixa", null, ClasseDeInvestimento.RendaFixa, 1600m, null, false));
    }
}
