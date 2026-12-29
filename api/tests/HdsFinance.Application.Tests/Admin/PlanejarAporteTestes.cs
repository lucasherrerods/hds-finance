using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Assistente;
using HdsFinance.Application.Extratos;
using HdsFinance.Application.Relatorios;
using HdsFinance.Application.Tests.Assistente;
using HdsFinance.Domain;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;

namespace HdsFinance.Application.Tests.Admin;

public class PlanejarAporteTestes
{
    private static readonly PosicaoNaB3 Posicao = new(new DateOnly(2026, 12, 29),
    [
        new AtivoNaB3("EMPRESA", "ABCD3", ClasseDeInvestimento.RendaVariavel, 45m, 1700m),
        new AtivoNaB3("FUNDO", "EFGH11", ClasseDeInvestimento.RendaVariavel, 320m, 3200m),
        new AtivoNaB3("CDB BANCO", null, ClasseDeInvestimento.RendaFixa, 1m, 4000m, "CDB1", new DateOnly(2028, 1, 10)),
        new AtivoNaB3("CDB BANCO", null, ClasseDeInvestimento.RendaFixa, 1m, 1000m, "CDB2"),
    ]);

    private static readonly Dictionary<string, decimal> Metas = new() { ["ABCD3"] = 20m, ["EFGH11"] = 30m };

    private readonly AportesFalsos _aportes = new();
    private readonly IRepositorioDePosicao _posicoes = Substitute.For<IRepositorioDePosicao>();
    private readonly IFonteDeCotacoes _cotacoes = Substitute.For<IFonteDeCotacoes>();

    public PlanejarAporteTestes()
    {
        _posicoes.ObterAsync(Arg.Any<CancellationToken>()).Returns(Posicao);
        _cotacoes.ConsultarAsync(Arg.Any<IReadOnlyCollection<string>>(), Arg.Any<CancellationToken>())
            .Returns(new Dictionary<string, decimal> { ["ABCD3"] = 40m });
    }

    private PlanejarAporte Montar(params Transacao[] transacoes)
    {
        var repositorio = Substitute.For<IRepositorioDeTransacoes>();
        repositorio.ListarAsync(Arg.Any<CancellationToken>()).Returns(transacoes);
        var tempo = new FakeTimeProvider(new DateTimeOffset(2026, 12, 30, 12, 0, 0, TimeSpan.Zero));
        var registro = new RegistroFalso();
        var fechar = new FecharMes(repositorio, registro, new GerarRelatorio(Substitute.For<IGeradorDeRelatorio>(), tempo), Substitute.For<INotificador>(), tempo);
        return new PlanejarAporte(new ConsultarHistorico(repositorio, fechar, registro, new OrcamentosFalsos(), tempo), _posicoes, _aportes, _cotacoes, tempo);
    }

    private static Transacao Salario(int mes, decimal valor = 5000m) => new(new DateOnly(2026, mes, 5), valor, "Salário", TipoDeTransacao.Comum);

    [Fact]
    public async Task Sugere_trinta_por_cento_das_entradas_e_reparte_pelas_metas_com_a_cotacao_do_dia()
    {
        await _aportes.ConfigurarAsync(new ConfiguracaoDoAporte(Metas: Metas));

        var s = (ResultadoDoAporte.Simulado)await Montar(Salario(11), Salario(12)).SimularAsync(new PedidoDeAporte());

        s.Sugerido.Should().Be(1500m);
        s.Base!.Mes.Should().Be(new MesDeReferencia(2026, 12));
        s.Divisao.Compras.Select(c => c.Compra).Should().Equal(250m, 480m, 750m);
        s.Divisao.Compras.Select(c => c.Ativo.PrecoDaCotacao).Should().Equal(false, true, false);
        s.RendaFixaPorMes.Should().Be(750m);
    }

    [Fact]
    public async Task Mes_que_mal_comecou_usa_as_entradas_do_anterior()
    {
        var s = (ResultadoDoAporte.Simulado)await Montar(Salario(11), Salario(12, 50m)).SimularAsync(new PedidoDeAporte(Percentual: 10m));

        s.Base.Should().Be(new BaseDoAporte(new MesDeReferencia(2026, 11), 5000m));
        s.Divisao.Aporte.Should().Be(500m);
    }

    [Fact]
    public async Task O_que_a_pessoa_mexe_vale_mais_que_a_cotacao_e_o_salvo()
    {
        var s = (ResultadoDoAporte.Simulado)await Montar(Salario(12)).SimularAsync(new PedidoDeAporte(
            Aporte: 1000m, Metas: Metas, Travados: new Dictionary<string, decimal> { ["ABCD3"] = 2m }, Precos: new Dictionary<string, decimal> { ["ABCD3"] = 50m }));

        s.Divisao.Compras.Single(c => c.Ativo.Codigo == "ABCD3").Should().Match<CompraPlanejada>(c => c.Compra == 100m && c.Travado && c.Ativo.Preco == 50m);
        _aportes.Configuracao.Metas.Should().BeNull();
    }

    [Fact]
    public async Task Sem_posicao_ou_com_valores_invalidos_nao_simula()
    {
        var planejar = Montar(Salario(12));
        foreach (var invalido in new[]
        {
            new PedidoDeAporte(Aporte: -1m), new PedidoDeAporte(Percentual: 0m), new PedidoDeAporte(Metas: new Dictionary<string, decimal> { ["ABCD3"] = 60m, ["EFGH11"] = 50m }),
            new PedidoDeAporte(Travados: new Dictionary<string, decimal> { ["ABCD3"] = 1.5m }), new PedidoDeAporte(Precos: new Dictionary<string, decimal> { ["ABCD3"] = 0m }),
        })
        {
            (await planejar.SimularAsync(invalido)).Should().BeOfType<ResultadoDoAporte.Invalido>();
        }

        _posicoes.ObterAsync(Arg.Any<CancellationToken>()).Returns((PosicaoNaB3?)null);
        (await planejar.SimularAsync(new PedidoDeAporte())).Should().BeOfType<ResultadoDoAporte.SemPosicao>();
        (await planejar.RendaFixaPorMesAsync()).Should().BeNull();
    }

    [Fact]
    public async Task Guarda_o_plano_com_o_motivo_e_acompanha_com_o_preco_de_hoje()
    {
        var planejar = Montar(Salario(12));

        (await planejar.GuardarPlanoAsync(new PedidoDeAporte(Metas: Metas), " Voltar para a meta ")).Should().BeOfType<ResultadoDoAporte.Simulado>();
        (await planejar.GuardarPlanoAsync(new PedidoDeAporte(Aporte: 10m, Travados: new Dictionary<string, decimal> { ["ABCD3"] = 1m }), null)).Should().BeOfType<ResultadoDoAporte.Invalido>();

        var acompanhados = await planejar.PlanosAsync();
        var plano = acompanhados.Planos.Should().ContainSingle().Subject;
        plano.Motivo.Should().Be("Voltar para a meta");
        plano.Data.Should().Be(new DateOnly(2026, 12, 30));
        plano.Itens.Should().HaveCount(3).And.Contain(new ItemDoPlano("EMPRESA", "ABCD3", 480m, 12m, 40m));
        acompanhados.PrecosDeHoje.Should().Equal(new Dictionary<string, decimal> { ["ABCD3"] = 40m, ["EFGH11"] = 10m });
    }

    [Fact]
    public async Task A_explicacao_so_sai_ligada_e_manda_codigos_e_porcentagens_sem_valores()
    {
        var preferencias = Substitute.For<IRepositorioDePreferencias>();
        preferencias.ObterAsync(Arg.Any<CancellationToken>()).Returns(new PreferenciasDaIa());
        var ia = new AssistenteFalso("{\"texto\":\"ABCD3 recebeu mais porque estava abaixo da meta de 20,0%. Ela deve subir 87% no ano. Você ganharia R$ 300,00.\"}");
        var explicar = new ExplicarAporte(preferencias, Montar(Salario(12)), ia);

        (await explicar.ExecutarAsync(new PedidoDeAporte(Metas: Metas), "por quê?")).Should().BeOfType<ResultadoDaExplicacao.Desligado>();
        ia.Pedidos.Should().BeEmpty();

        preferencias.ObterAsync(Arg.Any<CancellationToken>()).Returns(new PreferenciasDaIa(ExplicarAporte: true));
        var explicado = (ResultadoDaExplicacao.Explicado)await explicar.ExecutarAsync(new PedidoDeAporte(Metas: Metas), "por quê?");

        explicado.Texto.Should().Be("ABCD3 recebeu mais porque estava abaixo da meta de 20,0%.");
        var pedido = ia.Pedidos.Should().ContainSingle().Subject;
        pedido.Should().Contain("- ABCD3: 18,0% | 20,0% | 32,0% | 19,9%").And.Contain("Se toda a bolsa cair 20%").And.Contain("Pergunta: por quê?");
        pedido.Should().NotContain("R$").And.NotContain("1500").And.NotContain("1.500").And.NotContain("480").And.NotContain("EMPRESA").And.NotContain("CDB");
    }

    private sealed class AportesFalsos : IRepositorioDeAportes
    {
        private readonly List<PlanoDeAporte> _planos = [];

        public ConfiguracaoDoAporte Configuracao { get; private set; } = new();

        public Task<ConfiguracaoDoAporte> ConfiguracaoAsync(CancellationToken cancelamento = default) => Task.FromResult(Configuracao);

        public Task ConfigurarAsync(ConfiguracaoDoAporte configuracao, CancellationToken cancelamento = default)
        {
            Configuracao = configuracao;
            return Task.CompletedTask;
        }

        public Task<IReadOnlyList<PlanoDeAporte>> PlanosAsync(CancellationToken cancelamento = default) => Task.FromResult<IReadOnlyList<PlanoDeAporte>>([.. _planos]);

        public Task GuardarPlanoAsync(PlanoDeAporte plano, CancellationToken cancelamento = default)
        {
            _planos.Add(plano);
            return Task.CompletedTask;
        }

        public Task<bool> ApagarPlanoAsync(int id, CancellationToken cancelamento = default) => Task.FromResult(_planos.RemoveAll(p => p.Id == id) > 0);
    }
}
