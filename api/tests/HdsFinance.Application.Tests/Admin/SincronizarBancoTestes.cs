using FluentAssertions;
using HdsFinance.Application.Acesso;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Extratos;
using HdsFinance.Domain;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;

namespace HdsFinance.Application.Tests.Admin;

public class SincronizarBancoTestes
{
    private sealed class BancoFalso : IConexaoComBanco, IRepositorioDoBanco
    {
        public bool Configurada { get; set; } = true;

        public LeituraDoBanco Leitura { get; set; } = new LeituraDoBanco.Falhou(FalhaDoBanco.ForaDoAr);

        public int Leituras { get; private set; }

        public EstadoDoBanco? Estado { get; private set; }

        public Task<LeituraDoBanco> LerAsync(DateOnly desde, CancellationToken cancelamento = default)
        {
            Leituras++;
            return Task.FromResult(Leitura);
        }

        public Task<EstadoDoBanco?> ObterAsync(CancellationToken cancelamento = default) => Task.FromResult(Estado);

        public Task GuardarAsync(EstadoDoBanco estado, CancellationToken cancelamento = default)
        {
            Estado = estado;
            return Task.CompletedTask;
        }
    }

    private static readonly DateTimeOffset Agora = new(2026, 12, 29, 12, 0, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset Antes = Agora.AddDays(-20);

    private readonly FakeTimeProvider _tempo = new(Agora);
    private readonly BancoFalso _banco = new();
    private readonly RegistroFalso _registro = new();
    private readonly CanalFalso _canal = new();
    private readonly AparelhosFalsos _aparelhos = new();
    private readonly IRepositorioDePosicao _posicoes = Substitute.For<IRepositorioDePosicao>();
    private readonly IRepositorioDeTransacoes _transacoes = Substitute.For<IRepositorioDeTransacoes>();
    private readonly UsuarioAtual _usuario = new();
    private readonly List<Transacao> _guardadas = [];

    public SincronizarBancoTestes()
    {
        _usuario.Definir(Guid.NewGuid(), dono: true);
        _registro.Todos.Add((new DateOnly(2026, 12, 20), 100m, Banco.Inter));
        _posicoes.ObterAsync(Arg.Any<CancellationToken>()).Returns((PosicaoNaB3?)null);
        _transacoes.ListarAsync(Arg.Any<CancellationToken>()).Returns(_ => _guardadas.ToList());
        _transacoes.ChavesExistentesAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>())
            .Returns(c => c.Arg<IEnumerable<string>>().Where(k => _guardadas.Any(t => t.ChaveDeDeduplicacao == k)).ToHashSet());
        _transacoes.When(t => t.AdicionarAsync(Arg.Any<IReadOnlyCollection<Transacao>>(), Arg.Any<CancellationToken>()))
            .Do(c => _guardadas.AddRange(c.Arg<IReadOnlyCollection<Transacao>>()));
    }

    private SincronizarBanco Sincronizar()
    {
        var desligados = Substitute.For<IRepositorioDeAvisosDesligados>();
        desligados.ListarAsync(Arg.Any<CancellationToken>()).Returns([]);
        var avisos = new AvisosDaConta(
            new NotificarAparelhos(_aparelhos, _canal, _tempo), _transacoes, Substitute.For<IRepositorioDeOrcamentos>(), Substitute.For<IRepositorioDeRecorrentes>(),
            desligados, new AvisosEnviadosFalsos(), _registro, Categorizador.Padrao, _tempo);
        return new SincronizarBanco(
            _banco, _banco, _transacoes, _registro, new ImportarFatura(Substitute.For<ILeitorDeFatura>(), _transacoes), _posicoes, new ClassificadorDeTipo(), avisos, _usuario, _tempo);
    }

    private static LancamentoLido L(string id, int dia, decimal valor, string descricao, int mes = 12) =>
        new(id, new DateOnly(2026, mes, dia), valor, descricao, Antes);

    private void Chega(LancamentoLido[]? conta = null, decimal? saldo = null, CartaoLido? cartao = null, params AtivoNaB3[] investimentos) =>
        _banco.Leitura = new LeituraDoBanco.Lida(_tempo.GetUtcNow(), null, conta is null ? null : new ContaLida(saldo, conta), cartao, investimentos);

    private Task<ResultadoDaSincronizacao> DepoisDeUmDia()
    {
        _tempo.Advance(TimeSpan.FromDays(1));
        return Sincronizar().ExecutarAsync(doAgendador: true);
    }

    [Fact]
    public async Task Sem_chaves_ou_fora_da_conta_do_dono_nao_le_nada()
    {
        _banco.Configurada = false;
        (await Sincronizar().ExecutarAsync(false)).Should().BeOfType<ResultadoDaSincronizacao.Desligada>();

        _banco.Configurada = true;
        _usuario.Definir(Guid.NewGuid());
        (await Sincronizar().ExecutarAsync(false)).Should().BeOfType<ResultadoDaSincronizacao.Desligada>();
        _banco.Leituras.Should().Be(0);
    }

    [Fact]
    public async Task Da_conta_traz_so_o_que_veio_depois_dos_arquivos_ate_o_ultimo_dia_inteiro()
    {
        Chega([
            L("a", 20, -10m, "Antes"), L("b", 21, -30m, "Mercado"), L("c", 28, 500m, "Pix recebido"),
            L("d", 29, -7m, "Hoje"), L("e", 27, -9m, "Agendado") with { Efetivado = false }, L("f", 22, 40m, "Credito") with { DeInvestimento = true },
        ], saldo: 1000m);

        (await Sincronizar().ExecutarAsync(false)).Should().Be(new ResultadoDaSincronizacao.Feita(3));

        _guardadas.Select(t => (t.IdExterno, t.Tipo)).Should().BeEquivalentTo(new[]
        {
            ("banco:b", TipoDeTransacao.Comum), ("banco:c", TipoDeTransacao.Comum), ("banco:f", TipoDeTransacao.MovimentacaoDeInvestimento),
        });
        _registro.Extratos[^1].Should().Be((new DateOnly(2026, 12, 28), 1007m));
    }

    [Fact]
    public async Task Sincronizar_de_novo_nao_repete_e_o_que_a_pessoa_apagou_continua_apagado()
    {
        Chega([L("b", 21, -30m, "Mercado")]);
        await Sincronizar().ExecutarAsync(false);
        (await Sincronizar().ExecutarAsync(false)).Should().BeOfType<ResultadoDaSincronizacao.MuitoRecente>();

        _guardadas.Clear();
        Chega([L("b", 21, -30m, "Mercado"), L("g", 23, -5m, "Atrasada") with { AtualizadoEm = Agora.AddHours(3) }]);
        (await DepoisDeUmDia()).Should().Be(new ResultadoDaSincronizacao.Feita(1));

        _guardadas.Should().ContainSingle().Which.Descricao.Should().Be("Atrasada");
    }

    [Fact]
    public async Task O_agendador_nao_le_de_novo_no_mesmo_periodo_mas_o_botao_le()
    {
        Chega([]);
        await Sincronizar().ExecutarAsync(true);
        _tempo.Advance(TimeSpan.FromHours(1));

        (await Sincronizar().ExecutarAsync(true)).Should().BeOfType<ResultadoDaSincronizacao.MuitoRecente>();
        (await Sincronizar().ExecutarAsync(false)).Should().BeOfType<ResultadoDaSincronizacao.Feita>();
        _banco.Leituras.Should().Be(2);
    }

    [Fact]
    public async Task O_extrato_incluido_depois_nao_repete_o_que_a_conexao_trouxe()
    {
        Chega([L("b", 21, -30m, "Compra no debito mercado"), L("c", 22, -30m, "Outra")]);
        await Sincronizar().ExecutarAsync(false);
        Transacao DoArquivo(int dia, decimal valor, string id) => new(new DateOnly(2026, 12, dia), valor, "MERCADO", TipoDeTransacao.Comum, id);
        var leitor = Substitute.For<ILeitorDeExtrato>();
        leitor.Formato.Returns(FormatoDeExtrato.Ofx);
        leitor.LerAsync(Arg.Any<Stream>(), Arg.Any<CancellationToken>())
            .Returns(new ResultadoDaLeitura.Sucesso([DoArquivo(21, -30m, "x"), DoArquivo(22, -30m, "y"), DoArquivo(22, -30m, "z")], null, null));

        var resultado = await new ImportarExtrato([leitor], _transacoes).ExecutarAsync(Stream.Null, FormatoDeExtrato.Ofx);

        resultado.Should().BeOfType<ResultadoDaImportacao.Importado>();
        _guardadas.Should().HaveCount(3);
    }

    [Fact]
    public async Task Compra_do_cartao_entra_provisoria_e_vira_fatura_quando_o_total_bate()
    {
        var compra = L("k1", 22, -40m, "Loja");
        var parcela = L("k2", 1, -10m, "Curso (Parcela 02 de 03)", mes: 11);
        Chega([], cartao: new CartaoLido([compra, L("k0", 10, -5m, "Antes do inicio"), parcela with { Data = new DateOnly(2026, 11, 25) }], []));

        (await Sincronizar().ExecutarAsync(false)).Should().Be(new ResultadoDaSincronizacao.Feita(2));
        LancamentoRapido.Conciliar(_guardadas).Should().OnlyContain(t => t.Tipo == TipoDeTransacao.CompraNoCartao && t.Data > new DateOnly(2026, 12, 20));

        Chega([], cartao: new CartaoLido([compra with { Fatura = "f" }], [new FaturaLida("f", new DateOnly(2027, 1, 10), 40m)]));
        await DepoisDeUmDia();

        _banco.Estado!.FaturaQueNaoFechou.Should().BeNull();
        LancamentoRapido.Conciliar(_guardadas).Where(t => t.Descricao == "Loja").Should().ContainSingle()
            .Which.IdExterno.Should().StartWith("fatura|2027-01-10");
    }

    [Fact]
    public async Task Fatura_com_linha_faltando_continua_provisoria_e_pede_o_pdf()
    {
        Chega([], cartao: new CartaoLido([L("k1", 22, -40m, "Loja") with { Fatura = "f" }], [new FaturaLida("f", new DateOnly(2027, 1, 10), 55m)]));

        await Sincronizar().ExecutarAsync(false);

        _banco.Estado!.FaturaQueNaoFechou.Should().Be(new DateOnly(2027, 1, 10));
        _guardadas.Should().ContainSingle().Which.IdExterno.Should().StartWith(LancamentoRapido.PrefixoDaChave);
    }

    [Fact]
    public async Task Pagamento_da_fatura_nao_conta_duas_vezes_mas_sem_as_compras_continua_gasto()
    {
        Chega([L("p", 22, -40m, "Pagamento efetuado: fatura cartao Inter")]);
        await Sincronizar().ExecutarAsync(false);
        _guardadas.Should().ContainSingle().Which.Tipo.Should().Be(TipoDeTransacao.Comum);

        _guardadas.Clear();
        _guardadas.Add(new Transacao(new DateOnly(2026, 12, 2), -40m, "Loja", TipoDeTransacao.CompraNoCartao, "fatura|2026-12-24|compra|0"));
        LancamentoDoBanco.ReconhecerPagamentoDeFatura(
                new Transacao(new DateOnly(2026, 12, 22), -40m, "Pagamento efetuado: fatura cartao Inter", TipoDeTransacao.Comum), _guardadas)
            .Tipo.Should().Be(TipoDeTransacao.PagamentoDeFatura);
    }

    [Fact]
    public async Task Autorizacao_vencida_avisa_uma_vez_e_servico_fora_do_ar_nao_avisa()
    {
        await _aparelhos.GuardarAsync(new Aparelho("https://push/1", "c", "s"), Agora);
        await Sincronizar().ExecutarAsync(true);
        _canal.Enviados.Should().BeEmpty();

        _banco.Leitura = new LeituraDoBanco.Falhou(FalhaDoBanco.AutorizacaoVencida);
        (await DepoisDeUmDia()).Should().Be(new ResultadoDaSincronizacao.Falhou(FalhaDoBanco.AutorizacaoVencida));
        await DepoisDeUmDia();

        _canal.Enviados.Should().ContainSingle().Which.Aviso.Should().Be(TextoDosAvisos.Banco);
        _banco.Estado!.Problema.Should().Be(FalhaDoBanco.AutorizacaoVencida);
    }

    [Theory]
    [InlineData("ABCD3", true)]
    [InlineData("OUTR4", false)]
    public async Task A_posicao_so_e_atualizada_com_os_mesmos_ativos(string codigo, bool atualiza)
    {
        AtivoNaB3 Acao(string qual, decimal valor) => new("EMPRESA", qual, ClasseDeInvestimento.RendaVariavel, 10m, valor);
        _posicoes.ObterAsync(Arg.Any<CancellationToken>()).Returns(new PosicaoNaB3(new DateOnly(2026, 12, 1), [Acao("ABCD3", 100m)]));
        Chega([], investimentos: Acao(codigo, 130m));

        await Sincronizar().ExecutarAsync(false);

        await _posicoes.Received(atualiza ? 1 : 0).SubstituirAsync(
            Arg.Is<PosicaoNaB3>(p => p.Data == new DateOnly(2026, 12, 29) && p.Ativos[0].Valor == 130m), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Conferir_compara_sem_gravar()
    {
        _guardadas.Add(new Transacao(new DateOnly(2026, 12, 5), -30m, "MERCADO", TipoDeTransacao.Comum, "x"));
        Chega([L("a", 5, -30m, "Mercado"), L("b", 6, -12m, "So no banco"), L("c", 25, -1m, "Depois")],
            cartao: new CartaoLido([L("k", 1, -40m, "Loja") with { Fatura = "f" }], [new FaturaLida("f", new DateOnly(2026, 12, 10), 40m)]));

        var (c, _) = await new ConferirBanco(_banco, _transacoes, _registro, _posicoes, _tempo).ExecutarAsync();

        (c!.NaConta, c.NoPeriodoDosArquivos, c.IguaisAosArquivos, c.Faturas, c.FaturasQueFecham).Should().Be((3, 2, 1, 1, 1));
        _guardadas.Should().ContainSingle();
        _banco.Estado.Should().BeNull();
    }
}
