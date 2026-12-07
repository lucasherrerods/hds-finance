using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Extratos;
using HdsFinance.Domain;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;

namespace HdsFinance.Application.Tests.Admin;

public class RegistrarLancamentoRapidoTestes
{
    private readonly IRepositorioDeTransacoes _repositorio = Substitute.For<IRepositorioDeTransacoes>();
    private readonly FakeTimeProvider _tempo = new(new DateTimeOffset(2026, 10, 5, 15, 0, 0, TimeSpan.Zero));

    public RegistrarLancamentoRapidoTestes() =>
        _repositorio.ListarAsync(Arg.Any<CancellationToken>()).Returns([]);

    private RegistrarLancamentoRapido Registrar() =>
        new(_repositorio, new Categorizador([new RegraDeCategoria("Alimentação", ["padaria"])]), _tempo);

    [Fact]
    public async Task Guarda_o_gasto_provisorio_de_hoje_com_a_categoria_das_regras()
    {
        var resultado = await Registrar().ExecutarAsync("R$ 12,34", "Padaria Pao Quente", "Inter");

        var registrado = resultado.Should().BeOfType<ResultadoDoLancamentoRapido.Registrado>().Subject.Transacao;
        registrado.Valor.Should().Be(-12.34m);
        registrado.Data.Should().Be(new DateOnly(2026, 10, 5));
        registrado.Categoria.Should().Be("Alimentação");
        registrado.Provisoria.Should().BeTrue();
        await _repositorio.Received(1).AdicionarAsync(
            Arg.Is<IReadOnlyCollection<Transacao>>(l => l.Single().Provisoria && l.Single().Valor == -12.34m), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Usa_a_categoria_escolhida_da_ultima_vez_no_mesmo_lugar()
    {
        var anterior = LancamentoRapido.Criar(new DateOnly(2026, 9, 1), 20m, "Bar do Ze", null, "a") with { Categoria = "Lazer" };
        _repositorio.ListarAsync(Arg.Any<CancellationToken>()).Returns([anterior]);

        var resultado = await Registrar().ExecutarAsync("R$ 30,00", "BAR DO ZÉ", null);

        resultado.Should().BeOfType<ResultadoDoLancamentoRapido.Registrado>().Which.Transacao.Categoria.Should().Be("Lazer");
        await _repositorio.Received(1).AdicionarAsync(
            Arg.Is<IReadOnlyCollection<Transacao>>(l => l.Single().Categoria == "Lazer"), Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData("abc", "Padaria")]
    [InlineData("R$ 10,00", " ")]
    public async Task Recusa_valor_ou_estabelecimento_invalido(string valor, string estabelecimento)
    {
        (await Registrar().ExecutarAsync(valor, estabelecimento, null)).Should().BeOfType<ResultadoDoLancamentoRapido.Invalido>();

        await _repositorio.DidNotReceiveWithAnyArgs().AdicionarAsync(default!, default);
    }
}
