using FluentAssertions;
using HdsFinance.Domain;

namespace HdsFinance.Domain.Tests;

public class LancamentoRapidoTestes
{
    private static readonly DateOnly Dia = new(2026, 10, 5);

    private static Transacao Provisorio(decimal valor = 30m, string estabelecimento = "Padaria Pao Quente", string id = "1", DateOnly? data = null) =>
        LancamentoRapido.Criar(data ?? Dia, valor, estabelecimento, "Inter Black", id);

    [Theory]
    [InlineData("R$ 12,34", 12.34)]
    [InlineData("R$ 1.234,56", 1234.56)]
    [InlineData("R$ 7,90", 7.90)]
    [InlineData("-R$ 12,34", 12.34)]
    [InlineData("12.5", 12.5)]
    [InlineData("1,234.56", 1234.56)]
    [InlineData("30", 30)]
    public void Le_o_valor_como_o_atalho_manda(string texto, decimal esperado) =>
        LancamentoRapido.LerValor(texto).Should().Be(esperado);

    [Theory]
    [InlineData("")]
    [InlineData("abc")]
    [InlineData("R$ 0,00")]
    public void Recusa_valor_vazio_ou_zero(string texto) =>
        LancamentoRapido.LerValor(texto).Should().BeNull();

    [Fact]
    public void Vira_gasto_provisorio_que_nao_mexe_no_saldo()
    {
        var lancamento = Provisorio();

        lancamento.Valor.Should().Be(-30m);
        lancamento.Provisoria.Should().BeTrue();
        lancamento.EhGasto.Should().BeTrue();
        lancamento.MexeNoSaldo.Should().BeFalse();
        lancamento.ChaveDeDeduplicacao.Should().StartWith("atalho:");
    }

    [Fact]
    public void Cartao_do_nubank_entra_no_nubank() =>
        LancamentoRapido.Criar(Dia, 10m, "Loja", "Nubank Ultravioleta", "1").Banco.Should().Be(Banco.Nubank);

    [Fact]
    public void Some_quando_o_banco_traz_a_mesma_compra()
    {
        var doBanco = new Transacao(Dia.AddDays(1), -30m, "PAG*PAOQUENTE LTDA", TipoDeTransacao.CompraNoCartao, "fatura:x");

        var conciliadas = LancamentoRapido.Conciliar([Provisorio(), doBanco]);

        conciliadas.Should().ContainSingle().Which.Should().Be(doBanco);
    }

    [Fact]
    public void A_categoria_escolhida_no_provisorio_passa_para_a_do_banco()
    {
        var doBanco = new Transacao(Dia, -30m, "PAG*PAOQUENTE", TipoDeTransacao.Comum);

        var conciliadas = LancamentoRapido.Conciliar([Provisorio() with { Categoria = "Alimentação" }, doBanco]);

        conciliadas.Should().ContainSingle().Which.Categoria.Should().Be("Alimentação");
    }

    [Fact]
    public void Fica_quando_nada_do_banco_bate()
    {
        var outroValor = new Transacao(Dia, -31m, "PADARIA PAO QUENTE", TipoDeTransacao.Comum);
        var longeDemais = new Transacao(Dia.AddDays(10), -30m, "PADARIA PAO QUENTE", TipoDeTransacao.Comum);
        var entrada = new Transacao(Dia, 30m, "PADARIA PAO QUENTE", TipoDeTransacao.Comum);

        LancamentoRapido.Conciliar([Provisorio(), outroValor, longeDemais, entrada]).Should().HaveCount(4);
    }

    [Fact]
    public void Cada_compra_do_banco_confirma_um_provisorio_so()
    {
        var doBanco = new Transacao(Dia, -30m, "PADARIA", TipoDeTransacao.Comum);

        var conciliadas = LancamentoRapido.Conciliar([Provisorio(id: "1"), Provisorio(id: "2"), doBanco]);

        conciliadas.Should().HaveCount(2).And.ContainSingle(t => t.Provisoria);
    }

    [Fact]
    public void Prefere_a_compra_com_nome_parecido()
    {
        var mercado = Provisorio(estabelecimento: "Mercado Bom Preco", id: "1");
        var padaria = Provisorio(estabelecimento: "Padaria Pao Quente", id: "2");
        var daPadaria = new Transacao(Dia, -30m, "PAG*PADARIA", TipoDeTransacao.Comum);

        var conciliadas = LancamentoRapido.Conciliar([mercado, padaria, daPadaria]);

        conciliadas.Where(t => t.Provisoria).Should().ContainSingle().Which.Descricao.Should().Be("Mercado Bom Preco");
    }

    [Fact]
    public void O_mes_continua_fechando_com_o_provisorio()
    {
        var salario = new Transacao(Dia, 1000m, "Salario", TipoDeTransacao.Comum);

        var mes = ResumoMensal.PorMes([salario, Provisorio()], 1000m).Single();

        mes.Saidas.Should().Be(30m);
        mes.SaldoInicial.Should().Be(0m);
        mes.SaldoFinal.Should().Be(1000m);
    }
}
