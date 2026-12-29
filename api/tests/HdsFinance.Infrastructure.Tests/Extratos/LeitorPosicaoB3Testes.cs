using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Domain;
using HdsFinance.Infrastructure.Extratos;

namespace HdsFinance.Infrastructure.Tests.Extratos;

public class LeitorPosicaoB3Testes
{
    private readonly LeitorPosicaoB3 _leitor = new();

    [Fact]
    public void Le_cada_aba_junta_o_mesmo_ativo_de_duas_corretoras_e_ignora_a_linha_do_total()
    {
        var lida = _leitor.Ler(PosicaoFicticia.Montar(), "posicao-2026-12-29-10-20-30.xlsx")
            .Should().BeOfType<ResultadoDaLeituraDePosicao.Lida>().Subject;

        lida.Data.Should().Be(new DateOnly(2026, 12, 29));
        lida.Ativos.Should().Equal(
            new AtivoNaB3("EMPRESA EXEMPLO S.A.", "ABCD3", ClasseDeInvestimento.RendaVariavel, 110m, 3520m),
            new AtivoNaB3("FUNDO EXEMPLO", "EFGH11", ClasseDeInvestimento.RendaVariavel, 20m, 2000m),
            new AtivoNaB3("CDB - CDB000 - BANCO EXEMPLO", null, ClasseDeInvestimento.RendaFixa, 1m, 1000.75m, "CDB000"),
            new AtivoNaB3("Tesouro Selic 2031", null, ClasseDeInvestimento.RendaFixa, 0.04m, 630m) { Aplicado = 600m });
        lida.SemValor.Should().Be(1);
        lida.AbasNaoLidas.Should().BeEmpty();
    }

    [Fact]
    public void Renda_fixa_que_so_tem_o_valor_de_fechamento_tambem_entra()
    {
        var planilha = PosicaoFicticia.Planilha(("Renda Fixa", [
            ["Produto", "Valor Atualizado MTM", "Valor Atualizado CURVA", "Valor Atualizado FECHAMENTO"],
            ["DEB - EMPRESA EXEMPLO", "-", "-", 250.5m],
            ["CDB - BANCO EXEMPLO", "-", 100m, 99m],
        ]));

        var lida = (ResultadoDaLeituraDePosicao.Lida)_leitor.Ler(planilha, "arquivo.xlsx");

        lida.Ativos.Select(a => a.Valor).Should().Equal(250.5m, 100m);
        lida.SemValor.Should().Be(0);
    }

    [Fact]
    public void Dois_cdbs_com_o_mesmo_nome_ficam_separados_pelo_codigo_e_o_tesouro_usa_o_isin()
    {
        var planilha = PosicaoFicticia.Planilha(
            ("Renda Fixa", [
                ["Produto", "Código", "Vencimento", "Valor Atualizado CURVA"],
                ["CDB - BANCO EXEMPLO", "CDB111", "10/01/2028", 100m],
                ["CDB - BANCO EXEMPLO", "CDB222", "15/02/2029", 50m],
                ["CDB - BANCO EXEMPLO", "CDB111", "10/01/2028", 1m],
            ]),
            ("Tesouro Direto", [["Produto", "Código ISIN", "Vencimento", "Valor Atualizado"], ["Tesouro Selic 2031", "BRSTNCEXEMPLO", "01/03/2031", 30m]]));

        var lida = (ResultadoDaLeituraDePosicao.Lida)_leitor.Ler(planilha, "arquivo.xlsx");

        lida.Ativos.Select(a => (a.Titulo, a.Vencimento, a.Valor)).Should().Equal(
            ("CDB111", new DateOnly(2028, 1, 10), 101m), ("CDB222", new DateOnly(2029, 2, 15), 50m), ("BRSTNCEXEMPLO", new DateOnly(2031, 3, 1), 30m));
    }

    [Fact]
    public void Le_a_emissao_do_titulo()
    {
        var planilha = PosicaoFicticia.Planilha(("Renda Fixa", [
            ["Produto", "Código", "Data de Emissão", "Vencimento", "Valor Atualizado CURVA"], ["CDB - BANCO EXEMPLO", "CDB111", "01/12/2026", "10/01/2028", 100m]]));

        ((ResultadoDaLeituraDePosicao.Lida)_leitor.Ler(planilha, "a.xlsx")).Ativos.Single().Emissao.Should().Be(new DateOnly(2026, 12, 1));
    }

    [Fact]
    public void Le_as_negociacoes_com_venda_negativa_e_o_fracionario_no_mesmo_codigo()
    {
        var planilha = PosicaoFicticia.Negociacoes(
            PosicaoFicticia.Negocio("02/01/2026", "Compra", "ABCD3", 100m, 32.5m),
            PosicaoFicticia.Negocio("05/01/2026", "Venda", "ABCD3F", 7m, 33m));

        _leitor.Ler(planilha, "negociacao.xlsx").Should().BeOfType<ResultadoDaLeituraDePosicao.Negociacoes>().Which.Lista.Should().Equal(
            new NegociacaoNaB3(new DateOnly(2026, 1, 2), "ABCD3", 100m, 32.5m),
            new NegociacaoNaB3(new DateOnly(2026, 1, 5), "ABCD3", -7m, 33m));
    }

    [Fact]
    public void Negociacao_que_nao_da_para_ler_recusa_o_arquivo_e_diz_so_a_linha()
    {
        _leitor.Ler(PosicaoFicticia.Negociacoes(PosicaoFicticia.Negocio("02/01/2026", "Outra", "ABCD3", 1m, 1m)), "a.xlsx")
            .Should().Be(new ResultadoDaLeituraDePosicao.Invalida("Não foi possível ler a linha 2 das negociações."));
    }

    [Fact]
    public void Aba_desconhecida_com_produtos_e_avisada()
    {
        object?[] cabecalho = ["Produto", "Valor Atualizado"];
        var planilha = PosicaoFicticia.Planilha(("ETF", [cabecalho, ["IJKL11 - INDICE", 10m]]), ("Novidade", [cabecalho, ["ALGO", 10m]]));

        var lida = (ResultadoDaLeituraDePosicao.Lida)_leitor.Ler(planilha, "arquivo.xlsx");

        lida.Data.Should().BeNull();
        lida.Ativos.Should().ContainSingle();
        lida.AbasNaoLidas.Should().Equal("Novidade");
    }

    [Fact]
    public void Arquivo_que_nao_e_a_posicao_e_recusado()
    {
        _leitor.Ler("nao e planilha"u8.ToArray(), "a.xlsx").Should().BeOfType<ResultadoDaLeituraDePosicao.Invalida>();
        _leitor.Ler(PosicaoFicticia.Planilha(("Plan1", [["Nome", "Idade"], ["Fulano", 30m]])), "a.xlsx")
            .Should().BeOfType<ResultadoDaLeituraDePosicao.Invalida>().Which.Motivo.Should().NotContain("Fulano");
    }

    [Fact]
    public void Planilha_que_cresce_demais_ao_descompactar_e_recusada()
    {
        var enorme = PosicaoFicticia.Planilha(("ETF", [["Produto", "Valor Atualizado"], [new string('A', 21 * 1024 * 1024), 1m]]));

        enorme.Length.Should().BeLessThan(1024 * 1024);
        _leitor.Ler(enorme, "a.xlsx").Should().BeOfType<ResultadoDaLeituraDePosicao.Invalida>();
    }
}
