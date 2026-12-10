using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Extratos;
using HdsFinance.Domain;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;

namespace HdsFinance.Application.Tests.Admin;

public class RegistrarFaturaAbertaTestes
{
    private static readonly DateOnly Hoje = new(2026, 12, 10);
    private readonly IRepositorioDeTransacoes _repositorio = Substitute.For<IRepositorioDeTransacoes>();
    private readonly FakeTimeProvider _tempo = new(new DateTimeOffset(2026, 12, 10, 15, 0, 0, TimeSpan.Zero));

    public RegistrarFaturaAbertaTestes() => _repositorio.ListarAsync(Arg.Any<CancellationToken>()).Returns([]);

    private Task<ResultadoDaFatura> Registrar(params LinhaDaFatura[] lidas) =>
        new RegistrarFaturaAberta(_repositorio, _tempo).ExecutarAsync(lidas);

    [Fact]
    public async Task Guarda_as_novas_com_a_categoria_da_ultima_vez_e_conta_as_repetidas()
    {
        var anterior = LancamentoRapido.Criar(Hoje.AddDays(-1), 20m, "Bar do Ze", "Inter", "a") with { Categoria = "Lazer" };
        _repositorio.ListarAsync(Arg.Any<CancellationToken>()).Returns([anterior]);

        var resultado = await Registrar(new(Hoje.AddDays(-1), "BAR DO ZE", -20m), new(Hoje, "BAR DO ZE", -35m));

        resultado.Should().Be(new ResultadoDaFatura.Importada(1, 1));
        await _repositorio.Received(1).AdicionarAsync(
            Arg.Is<IReadOnlyCollection<Transacao>>(l => l.Single().Valor == -35m && l.Single().Categoria == "Lazer"), Arg.Any<CancellationToken>());
        await _repositorio.Received(1).DefinirOrigemAsync(
            anterior.ChaveDeDeduplicacao, Arg.Is<string>(id => id.StartsWith("atalho:fatura-aberta:")), Hoje.AddDays(-1), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Uma_compra_invalida_recusa_tudo()
    {
        var boa = new LinhaDaFatura(Hoje, "LOJA", -10m);
        LinhaDaFatura[] ruins =
            [boa with { Descricao = " " }, boa with { Valor = 0m }, boa with { Valor = -1.234m }, boa with { Data = Hoje.AddDays(5) }, boa with { Data = Hoje.AddYears(-9) }];

        foreach (var ruim in ruins)
        {
            (await Registrar(boa, ruim)).Should().BeOfType<ResultadoDaFatura.Invalida>();
        }

        (await Registrar()).Should().BeOfType<ResultadoDaFatura.Invalida>();
        await _repositorio.DidNotReceiveWithAnyArgs().AdicionarAsync(default!, default);
    }
}
