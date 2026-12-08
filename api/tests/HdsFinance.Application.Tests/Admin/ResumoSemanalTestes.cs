using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Assistente;
using HdsFinance.Application.Extratos;
using HdsFinance.Application.Relatorios;
using HdsFinance.Domain;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;

namespace HdsFinance.Application.Tests.Admin;

public class ResumoSemanalTestes
{
    private static readonly IndicesEconomicos Indices =
        IndicesEconomicos.De([new IndiceMensal(new MesDeReferencia(2026, 11), 1.05m)], [new IndiceMensal(new MesDeReferencia(2026, 10), 0.4m)], 15m);

    private readonly INotificadorSemanal _notificador = Substitute.For<INotificadorSemanal>();
    private readonly IMensageiro _mensageiro = Substitute.For<IMensageiro>();

    private EnviarResumoSemanal Montar(IReadOnlyList<Transacao> transacoes, bool comTelegram = false)
    {
        var repositorio = Substitute.For<IRepositorioDeTransacoes>();
        repositorio.ListarAsync(Arg.Any<CancellationToken>()).Returns(transacoes);
        // Segunda, 07/12/2026.
        var tempo = new FakeTimeProvider(new DateTimeOffset(2026, 12, 7, 11, 0, 0, TimeSpan.Zero));
        var registro = new RegistroFalso();
        var fechar = new FecharMes(repositorio, registro, new GerarRelatorio(Substitute.For<IGeradorDeRelatorio>(), tempo), Substitute.For<INotificador>(), tempo);
        var fonte = Substitute.For<IFonteDeIndices>();
        fonte.ConsultarAsync(Arg.Any<CancellationToken>()).Returns(Indices);
        var consultar = new ConsultarHistorico(repositorio, fechar, registro, new OrcamentosFalsos(), tempo);
        _mensageiro.Configurado.Returns(comTelegram);
        _notificador.EnviarAsync(default!, default!, default).ReturnsForAnyArgs(new ResultadoDoEnvio.Enviado());
        return new EnviarResumoSemanal(fechar, consultar, _notificador, tempo, mensageiro: _mensageiro, indices: fonte);
    }

    private static readonly Transacao[] Transacoes =
    [
        new(new DateOnly(2026, 11, 26), -50m, "Uber", TipoDeTransacao.Comum),
        new(new DateOnly(2026, 12, 1), 4000m, "Salario", TipoDeTransacao.Comum),
        new(new DateOnly(2026, 12, 2), -120m, "Mercado Exemplo", TipoDeTransacao.Comum),
        new(new DateOnly(2026, 12, 5), -30m, "Padaria Exemplo", TipoDeTransacao.Comum),
    ];

    [Fact]
    public async Task Envia_a_semana_anterior_com_o_livre_do_mes_e_os_indices()
    {
        await Montar(Transacoes).ExecutarAsync();

        await _notificador.Received(1).EnviarAsync(
            Arg.Is<ResumoSemanal>(r =>
                r.Semana.Inicio == new DateOnly(2026, 11, 30) && r.Semana.Gasto == 150m && r.Projecao != null && r.Indices == Indices),
            Arg.Is<IReadOnlyList<string>>(l =>
                l[0] == "Sua semana de 30/11 a 06/12" && l[1] == "Gastou R$ 150,00 em 2 compras, R$ 100,00 a mais que na semana anterior."
                && l.Contains("Maior gasto: Mercado Exemplo, R$ 120,00.")
                && l.Contains("CDI de novembro de 2026: 1,05%, IPCA de outubro de 2026: 0,40%.")),
            Arg.Any<CancellationToken>());
        await _mensageiro.DidNotReceiveWithAnyArgs().EnviarTextoAsync(default!);
    }

    [Fact]
    public async Task Com_telegram_manda_o_mesmo_texto_e_basta_um_canal_entregar()
    {
        _mensageiro.EnviarTextoAsync(default!).ReturnsForAnyArgs(true);
        var resumo = Montar(Transacoes, comTelegram: true);
        _notificador.EnviarAsync(default!, default!, default).ReturnsForAnyArgs(new ResultadoDoEnvio.Falha("sem e-mail"));

        var resultado = await resumo.ExecutarAsync();

        resultado.Should().BeOfType<ResultadoDoEnvio.Enviado>();
        await _mensageiro.Received(1).EnviarTextoAsync(Arg.Is<string>(t => t.StartsWith("Sua semana de 30/11 a 06/12\nGastou")), Arg.Any<CancellationToken>());
    }

    [Fact]
    public void Semana_sem_gasto_e_mes_que_passou_do_livre()
    {
        var semana = new ResumoDaSemana(new DateOnly(2026, 11, 30), new DateOnly(2026, 12, 6), 0m, 0m, 0, null, null);
        var projecao = new ProjecaoDoMes(new MesDeReferencia(2026, 12), 7, 31, 0m, 0m, 0m, 0m, 0m, 0m, -250m, 0m, 0m);

        TextoDoResumoSemanal.Linhas(new ResumoSemanal(semana, projecao, null)).Should().Equal(
            "Sua semana de 30/11 a 06/12", "Nenhum gasto na semana.", "O mês já passou R$ 250,00 do livre.");
    }
}
