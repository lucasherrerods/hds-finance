using FluentAssertions;
using HdsFinance.Domain;

namespace HdsFinance.Domain.Tests;

public class FaturaAbertaTestes
{
    private static readonly DateOnly Dia = new(2026, 11, 25);
    private int _ids;

    private static LinhaDaFatura Lida(decimal valor = -10m, string nome = "PADARIA MODELO", DateOnly? data = null) => new(data ?? Dia, nome, valor);

    private IReadOnlyList<Transacao> Novas(IEnumerable<Transacao> guardadas, params LinhaDaFatura[] lidas) =>
        Comparar(guardadas, lidas).Novas;

    private ComprasDosPrints Comparar(IEnumerable<Transacao> guardadas, params LinhaDaFatura[] lidas) =>
        FaturaAberta.Comparar(guardadas, lidas, () => (++_ids).ToString());

    private static Transacao DoBanco(DateOnly data, decimal valor = -10m, string nome = "PADARIA MODELO") =>
        new(data, valor, nome, TipoDeTransacao.CompraNoCartao, "fatura|2026-12-10|compra|0");

    private static Fatura FaturaCom(params LinhaDaFatura[] linhas)
    {
        var total = -linhas.Sum(l => l.Valor);
        return new Fatura(new DateOnly(2026, 12, 10), total, 0m, 0m, total, [new CartaoDaFatura(total, linhas)]);
    }

    [Fact]
    public void A_compra_do_print_entra_provisoria_sem_mexer_no_saldo()
    {
        var nova = Novas([], Lida()).Should().ContainSingle().Subject;

        nova.Provisoria.Should().BeTrue();
        nova.EhGasto.Should().BeTrue();
        nova.MexeNoSaldo.Should().BeFalse();
        nova.Valor.Should().Be(-10m);
    }

    [Fact]
    public void Enviar_os_mesmos_prints_de_novo_nao_traz_nada()
    {
        var antes = Novas([], Lida(), Lida(), Lida(-5m));

        antes.Should().HaveCount(3, "duas compras iguais no mesmo dia são duas");
        Novas(antes, Lida(), Lida(), Lida(-5m)).Should().BeEmpty();
        Novas(antes, Lida(), Lida(), Lida(), Lida(-5m)).Should().ContainSingle("a terceira igual é nova");
    }

    [Fact]
    public void A_compra_igual_de_outro_dia_e_nova() =>
        Novas(Novas([], Lida()), Lida(data: Dia.AddDays(1))).Should().ContainSingle();

    [Fact]
    public void O_que_a_carteira_ja_avisou_nao_entra_de_novo()
    {
        var aviso = LancamentoRapido.Criar(Dia, 10m, "Padaria Modelo", "Inter", "1");

        Novas([aviso], Lida(data: Dia.AddDays(1))).Should().BeEmpty();
        Novas([aviso], Lida(data: Dia.AddDays(1)), Lida(data: Dia)).Should().ContainSingle().Which.Data.Should().Be(Dia.AddDays(1));
    }

    [Fact]
    public void O_aviso_do_atalho_que_aparece_no_print_vira_compra_do_print()
    {
        var aviso = LancamentoRapido.Criar(Dia, 10m, "Padaria Modelo", "Inter", "1") with { Categoria = "Lazer", Oculta = true };
        var lida = Lida(nome: "PADARIA MODELO LTDA", data: Dia.AddDays(1));

        var (chave, compra) = Comparar([aviso], lida).DoAtalho.Should().ContainSingle().Subject;

        chave.Should().Be(aviso.ChaveDeDeduplicacao);
        compra.Should().Be(aviso with { Data = lida.Data, IdExterno = compra.IdExterno });
        compra.Provisoria.Should().BeTrue("a fatura fechada ainda vai confirmar");
        TransacaoCategorizada.De(compra, new Categorizador([])).NoCartao.Should().BeTrue();

        var deNovo = Comparar([compra], lida);
        deNovo.Novas.Should().BeEmpty();
        deNovo.DoAtalho.Should().BeEmpty();
    }

    [Fact]
    public void O_aviso_ja_confirmado_nao_vale_por_outra_compra()
    {
        var aviso = LancamentoRapido.Criar(Dia, 10m, "Padaria Modelo", "Inter", "1");

        Novas([aviso, DoBanco(Dia)], Lida(data: Dia.AddDays(2))).Should().ContainSingle();
    }

    [Fact]
    public void O_que_ja_veio_na_fatura_fechada_nao_entra() =>
        Novas([DoBanco(Dia)], Lida()).Should().BeEmpty();

    [Fact]
    public void Compra_do_nubank_nao_conta_como_a_mesma() =>
        Novas([DoBanco(Dia) with { Banco = Banco.Nubank }], Lida()).Should().ContainSingle();

    [Fact]
    public void A_parcela_conta_no_mes_da_cobranca() =>
        Novas([], Lida(-45m, "CURSO TESTE Parcela 4 de 6", new DateOnly(2026, 7, 8))).Single().Data.Should().Be(new DateOnly(2026, 10, 8));

    [Fact]
    public void Pagamento_fica_de_fora_e_estorno_abate()
    {
        Novas([], Lida(500m, "PAGAMENTO ON LINE")).Should().BeEmpty();
        Novas([], Lida(20m, "LOJA")).Should().ContainSingle().Which.Valor.Should().Be(20m);
    }

    [Fact]
    public void A_fatura_fechada_substitui_a_do_print_inclusive_a_parcela()
    {
        var parcela = Lida(-45m, "CURSO TESTE Parcela 4 de 6", new DateOnly(2026, 7, 8));
        var provisorias = Novas([], Lida(), parcela);
        var fatura = FaturaCom(Lida(), parcela with { Descricao = "CURSO TESTE (Parcela 04 de 06)" });
        Transacao[] guardadas = [.. provisorias, .. fatura.ParaTransacoes()];

        LancamentoRapido.Conciliar(guardadas).Should().NotContain(t => t.Provisoria);
        FaturaAberta.Sobras(guardadas, fatura).Should().BeEmpty();
    }

    [Fact]
    public void Sobra_a_que_foi_lida_errado_mas_nao_a_da_proxima_fatura()
    {
        var provisorias = Novas([], Lida(-34.90m), Lida(-7m, data: Dia.AddDays(9)));
        var aviso = LancamentoRapido.Criar(Dia, 3m, "Banca", "Inter", "1");
        var fatura = FaturaCom(Lida(-84.90m), Lida(-1m, data: Dia.AddDays(2)));

        FaturaAberta.Sobras([.. provisorias, aviso, .. fatura.ParaTransacoes()], fatura)
            .Should().ContainSingle().Which.Valor.Should().Be(-34.90m);
    }
}
