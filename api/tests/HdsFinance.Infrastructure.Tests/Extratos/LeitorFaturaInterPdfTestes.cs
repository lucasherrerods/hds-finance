using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Infrastructure.Extratos;
using QuestPDF.Fluent;

namespace HdsFinance.Infrastructure.Tests.Extratos;

public class LeitorFaturaInterPdfTestes
{
    private readonly LeitorFaturaInterPdf _leitor = new();

    [Theory]
    [InlineData(0)]
    [InlineData(5)]
    public void Le_as_compras_com_a_coluna_de_valores_alinhada_ou_nao(double desalinho)
    {
        var fatura = _leitor.Ler(FaturaFicticia.Montar(desalinho: desalinho), null)
            .Should().BeOfType<ResultadoDaLeituraDeFatura.Lida>().Subject.Fatura;

        fatura.Vencimento.Should().Be(new DateOnly(2026, 11, 2));
        fatura.Total.Should().Be(1050m);
        fatura.Cartoes.Should().ContainSingle().Which.Linhas.Select(l => (l.Data.ToString("yyyy-MM-dd"), l.Descricao, l.Valor)).Should().Equal(
            ("2026-07-09", "LOJA *Exemplo (Parcela 03 de 12)", -30m),
            ("2026-09-13", "LANCHE FICTICIO", -1070m),
            ("2026-09-15", "PAGTO DEBITO AUTOMATICO", 200m),
            ("2026-09-20", "LOJA ESTORNO", 10m),
            ("2026-10-01", "PAGAMENTO ON LINE", 40m));
        fatura.Confere().Should().BeTrue();
    }

    [Fact]
    public void Cartao_que_continua_na_outra_pagina_com_o_cabecalho_repetido_e_um_so()
    {
        var fatura = _leitor.Ler(FaturaFicticia.Montar(cabecalhoNaSegundaPagina: "CARTAO 1234****5678"), null)
            .Should().BeOfType<ResultadoDaLeituraDeFatura.Lida>().Subject.Fatura;

        fatura.Cartoes.Should().ContainSingle().Which.Linhas.Should().HaveCount(5);
        fatura.Confere().Should().BeTrue();
    }

    [Fact]
    public void Outro_cartao_antes_do_total_do_primeiro_e_recusado()
    {
        _leitor.Ler(FaturaFicticia.Montar(cabecalhoNaSegundaPagina: "CARTAO 9999****0000"), null)
            .Should().BeOfType<ResultadoDaLeituraDeFatura.Invalida>();
    }

    [Fact]
    public void Valor_que_nao_bate_com_o_total_nao_passa_na_conferencia()
    {
        var leitura = (ResultadoDaLeituraDeFatura.Lida)_leitor.Ler(FaturaFicticia.Montar("R$ 31,00"), null);

        leitura.Fatura.Confere().Should().BeFalse();
    }

    [Fact]
    public void Compra_sem_valor_e_recusada()
    {
        _leitor.Ler(FaturaFicticia.Montar("sem valor"), null).Should().BeOfType<ResultadoDaLeituraDeFatura.Invalida>();
    }

    [Fact]
    public void Le_o_desenho_de_2024()
    {
        var fatura = _leitor.Ler(FaturaFicticia.MontarAntiga(), null).Should().BeOfType<ResultadoDaLeituraDeFatura.Lida>().Subject.Fatura;

        fatura.Vencimento.Should().Be(new DateOnly(2024, 7, 7));
        fatura.Total.Should().Be(80m);
        fatura.Cartoes.Single().Linhas.Should().Equal(new HdsFinance.Domain.LinhaDaFatura(new DateOnly(2024, 6, 21), "Hna*Exemplo", -80m));
        fatura.Confere().Should().BeTrue();
    }

    [Fact]
    public void No_desenho_de_2024_o_total_tambem_precisa_bater()
    {
        var leitura = (ResultadoDaLeituraDeFatura.Lida)_leitor.Ler(FaturaFicticia.MontarAntiga("R$ 79,00"), null);

        leitura.Fatura.Confere().Should().BeFalse();
    }

    [Theory]
    [InlineData("LOJA\0EXEMPLO", "LOJA EXEMPLO")]
    [InlineData("LOJA\u0003 EXEMPLO", "LOJA EXEMPLO")]
    [InlineData("LOJA \uD83D", "LOJA")]
    [InlineData("AÇAÍ ☕ 😀", "AÇAÍ ☕ 😀")]
    public void Tira_do_texto_o_que_o_postgres_nao_aceita(string texto, string esperado)
    {
        LeitorFaturaInterPdf.TextoLimpo(texto).Should().Be(esperado);
    }

    [Fact]
    public void Com_senha_so_abre_com_a_senha_certa()
    {
        var protegida = Proteger(FaturaFicticia.Montar(), "segredo");

        _leitor.Ler(protegida, null).Should().BeOfType<ResultadoDaLeituraDeFatura.SenhaNecessaria>();
        _leitor.Ler(protegida, "errada").Should().BeOfType<ResultadoDaLeituraDeFatura.SenhaNecessaria>();
        _leitor.Ler(protegida, "segredo").Should().BeOfType<ResultadoDaLeituraDeFatura.Lida>();
    }

    [Fact]
    public void Arquivo_que_nao_e_pdf_e_recusado_sem_citar_o_conteudo()
    {
        _leitor.Ler("isto nao e pdf"u8.ToArray(), null)
            .Should().BeOfType<ResultadoDaLeituraDeFatura.Invalida>().Which.Motivo.Should().NotContain("isto");
    }

    private static byte[] Proteger(byte[] pdf, string senha)
    {
        var pasta = Directory.CreateTempSubdirectory("fatura-ficticia-");
        try
        {
            var (entrada, saida) = (Path.Combine(pasta.FullName, "a.pdf"), Path.Combine(pasta.FullName, "b.pdf"));
            File.WriteAllBytes(entrada, pdf);
            DocumentOperation.LoadFile(entrada)
                .Encrypt(new DocumentOperation.Encryption256Bit { UserPassword = senha, OwnerPassword = "dono" })
                .Save(saida);
            return File.ReadAllBytes(saida);
        }
        finally
        {
            pasta.Delete(recursive: true);
        }
    }
}
