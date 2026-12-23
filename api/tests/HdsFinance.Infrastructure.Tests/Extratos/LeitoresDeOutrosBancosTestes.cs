using System.Text;
using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Extratos;
using HdsFinance.Domain;
using HdsFinance.Infrastructure.Extratos;

namespace HdsFinance.Infrastructure.Tests.Extratos;

public class LeitoresDeOutrosBancosTestes
{
    private static Stream Amostra(string nome) => File.OpenRead(Path.Combine(AppContext.BaseDirectory, "samples", nome));

    private static async Task<ResultadoDaLeitura.Sucesso> LerCsvAsync(string nome)
    {
        await using var conteudo = Amostra(nome);
        return (await new LeitorCsvPorBanco().LerAsync(conteudo)).Should().BeOfType<ResultadoDaLeitura.Sucesso>().Subject;
    }

    private static async Task<ResultadoDaLeitura> LerItauAsync(byte[] pdf) =>
        await new LeitorExtratoItauPdf().LerAsync(new MemoryStream(pdf));

    [Fact]
    public async Task Le_a_conta_do_banco_do_brasil_em_windows_1252_sem_as_linhas_de_saldo()
    {
        var lida = await LerCsvAsync("bancodobrasil-conta.csv");

        lida.Banco.Should().Be(Banco.BancoDoBrasil);
        lida.SaldoFinal.Should().Be(1989.29m);
        lida.CobertoAte.Should().Be(new DateOnly(2026, 12, 21));
        lida.Transacoes.Should().OnlyContain(t => t.Banco == Banco.BancoDoBrasil);
        lida.Transacoes.Select(t => (t.Data, t.Valor, t.Descricao)).Should().Equal(
            (new DateOnly(2026, 12, 1), -7.59m, "Compra com Cartão - MERCADO EXEMPLO"),
            (new DateOnly(2026, 12, 1), 50m, "BB Rende Fácil"),
            (new DateOnly(2026, 12, 3), 351.05m, "Pix - Recebido - FULANA DE TAL"),
            (new DateOnly(2026, 12, 3), -250m, "Pix - Enviado - CICLANO EXEMPLO"),
            (new DateOnly(2026, 12, 7), 1879.63m, "Recebimento de Proventos - EMPRESA EXEMPLO"),
            (new DateOnly(2026, 12, 7), -133.80m, "Pagamento de Boleto - CONTA DE LUZ EXEMPLO"));
    }

    [Fact]
    public async Task Le_a_conta_do_santander_com_a_descricao_em_duas_linhas()
    {
        var lida = await LerCsvAsync("santander-conta.csv");

        lida.Banco.Should().Be(Banco.Santander);
        lida.SaldoFinal.Should().Be(231.35m);
        lida.CobertoAte.Should().Be(new DateOnly(2026, 12, 22));
        lida.Transacoes.Should().OnlyContain(t => t.Banco == Banco.Santander);
        lida.Transacoes.Select(t => (t.Data, t.Valor, t.Descricao)).Should().Equal(
            (new DateOnly(2026, 12, 1), 300m, "Pix recebido - Ciclano exemplo"),
            (new DateOnly(2026, 12, 2), -31.29m, "Pix enviado - Uber do brasil tecnologia"),
            (new DateOnly(2026, 12, 17), 968.40m, "Liquido de vencimento"),
            (new DateOnly(2026, 12, 18), -1000m, "Aplicacao cdb/rdb"),
            (new DateOnly(2026, 12, 18), 40m, "Resgate cdb/rdb"),
            (new DateOnly(2026, 12, 22), -45.76m, "Pix enviado - Fulana de tal"));
    }

    [Fact]
    public async Task Le_o_extrato_do_itau_sem_os_lancamentos_futuros()
    {
        var lida = (await LerItauAsync(ExtratoItauFicticio.Montar())).Should().BeOfType<ResultadoDaLeitura.Sucesso>().Subject;

        lida.Banco.Should().Be(Banco.Itau);
        lida.SaldoFinal.Should().Be(1123.48m);
        lida.CobertoAte.Should().Be(new DateOnly(2026, 12, 22));
        lida.Transacoes.Should().OnlyContain(t => t.Banco == Banco.Itau);
        lida.Transacoes.Select(t => (t.Data, t.Valor, t.Descricao)).Should().Equal(
            (new DateOnly(2026, 12, 1), 0.01m, "RENDIMENTOS - REND PAGO APLIC AUT MAIS"),
            (new DateOnly(2026, 12, 1), 1104.53m, "ENTRADA - PAGTO SALARIOS"),
            (new DateOnly(2026, 12, 2), -16.10m, "PAGAMENTO DE TARIFA - TAR PACOTE NOV/26"),
            (new DateOnly(2026, 12, 15), -1089.81m, "PIX ENVIADO - CICLANO EXEMPLO"),
            (new DateOnly(2026, 12, 15), -38.99m, "PAGAMENTO DE PIX QR CODE - UBER DO BRASIL TECNOLOGIA LTDA."),
            (new DateOnly(2026, 12, 18), 903.60m, "ENTRADA - PAGTO ADIANTAMENTO SALARIAL"));
    }

    [Fact]
    public async Task Pdf_que_nao_e_extrato_do_itau_e_recusado_sem_citar_o_conteudo()
    {
        var falha = (await LerItauAsync(FaturaFicticia.Montar())).Should().BeOfType<ResultadoDaLeitura.Falha>().Subject;

        falha.Motivo.Should().Be("O arquivo não parece um extrato da conta do Itaú.");
    }

    [Fact]
    public async Task Pdf_quebrado_e_recusado()
    {
        var falha = (await LerItauAsync(Encoding.UTF8.GetBytes("não é pdf"))).Should().BeOfType<ResultadoDaLeitura.Falha>().Subject;

        falha.Motivo.Should().Be("Não foi possível ler o PDF.");
    }

    [Theory]
    [InlineData("bancodobrasil-conta.csv")]
    [InlineData("santander-conta.csv")]
    public async Task O_mesmo_arquivo_da_as_mesmas_chaves(string amostra)
    {
        var chaves = async () => (await LerCsvAsync(amostra)).Transacoes.Select(t => t.IdExterno).ToList();

        (await chaves()).Should().OnlyHaveUniqueItems().And.NotContainNulls().And.Equal(await chaves());
    }

    [Fact]
    public async Task O_mesmo_pdf_do_itau_da_as_mesmas_chaves()
    {
        var chaves = async () => ((ResultadoDaLeitura.Sucesso)await LerItauAsync(ExtratoItauFicticio.Montar())).Transacoes.Select(t => t.IdExterno).ToList();

        (await chaves()).Should().OnlyHaveUniqueItems().And.NotContainNulls().And.Equal(await chaves());
    }

    [Fact]
    public async Task Linha_do_banco_do_brasil_com_valor_quebrado_diz_a_linha()
    {
        var texto = "\"Data\",\"Lançamento\",\"Detalhes\",\"Nº documento\",\"Valor\",\"Tipo Lançamento\"\n\"01/12/2026\",\"Pix - Enviado\",\"X\",\"1\",\"abc\",\"Saída\"";

        var falha = (await new LeitorCsvPorBanco().LerAsync(new MemoryStream(Encoding.UTF8.GetBytes(texto))))
            .Should().BeOfType<ResultadoDaLeitura.Falha>().Subject;

        falha.Should().Be(new ResultadoDaLeitura.Falha(2, "Valor da transação inválido."));
    }

    [Fact]
    public async Task Linha_do_santander_com_data_quebrada_diz_a_linha()
    {
        var texto = "Extrato de conta corrente\nData;Descrição;Valor;Saldo\n99/99/2026;Pix;-1,00;0,00";

        var falha = (await new LeitorCsvPorBanco().LerAsync(new MemoryStream(Encoding.UTF8.GetBytes(texto))))
            .Should().BeOfType<ResultadoDaLeitura.Falha>().Subject;

        falha.Should().Be(new ResultadoDaLeitura.Falha(3, "Data da transação inválida."));
    }

    [Fact]
    public async Task A_amostra_em_pdf_le_igual_ao_pdf_que_o_teste_monta()
    {
        // samples/itau-extrato.pdf serve aos testes da api, que não enxergam o montador.
        var amostra = (ResultadoDaLeitura.Sucesso)await LerItauAsync(File.ReadAllBytes(Path.Combine(AppContext.BaseDirectory, "samples", "itau-extrato.pdf")));
        var montado = (ResultadoDaLeitura.Sucesso)await LerItauAsync(ExtratoItauFicticio.Montar());

        amostra.Transacoes.Should().Equal(montado.Transacoes);
        amostra.SaldoFinal.Should().Be(montado.SaldoFinal);
    }

    [Fact]
    public void A_fatura_avisa_quando_o_pdf_e_extrato_do_itau()
    {
        new LeitorDeFaturas().Ler(ExtratoItauFicticio.Montar(), "extrato.pdf", null).Should().BeOfType<ResultadoDaLeituraDeFatura.ExtratoDaConta>();
        LeitorExtratoItauPdf.Reconhece(FaturaFicticia.Montar()).Should().BeFalse();
    }
}
