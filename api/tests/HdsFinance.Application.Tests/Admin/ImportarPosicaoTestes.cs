using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Domain;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;

namespace HdsFinance.Application.Tests.Admin;

public class ImportarPosicaoTestes
{
    private static readonly DateOnly Hoje = new(2026, 12, 29);
    private static readonly AtivoNaB3 Ativo = new("EMPRESA", "ABCD3", ClasseDeInvestimento.RendaVariavel, 10m, 500m);
    private readonly ILeitorDePosicao _leitor = Substitute.For<ILeitorDePosicao>();
    private readonly IRepositorioDePosicao _repositorio = Substitute.For<IRepositorioDePosicao>();

    private Task<ResultadoDaPosicao> ImportarAsync(DateOnly? data, params AtivoNaB3[] ativos)
    {
        _leitor.Ler(Arg.Any<byte[]>(), Arg.Any<string>()).Returns(new ResultadoDaLeituraDePosicao.Lida(data, ativos, 0, []));
        var tempo = new FakeTimeProvider(new DateTimeOffset(2026, 12, 29, 12, 0, 0, TimeSpan.Zero));
        return new ImportarPosicao(_leitor, _repositorio, tempo).ExecutarAsync([], "posicao.xlsx");
    }

    [Theory]
    [InlineData("2026-12-20", "2026-12-20")]
    [InlineData("2027-01-10", "2026-12-29")]
    [InlineData(null, "2026-12-29")]
    public async Task Usa_a_data_do_arquivo_ou_a_de_hoje(string? doArquivo, string esperada)
    {
        var data = DateOnly.Parse(esperada, System.Globalization.CultureInfo.InvariantCulture);

        var resultado = await ImportarAsync(doArquivo is null ? null : DateOnly.Parse(doArquivo, System.Globalization.CultureInfo.InvariantCulture), Ativo);

        resultado.Should().BeOfType<ResultadoDaPosicao.Importada>().Which.Data.Should().Be(data);
        await _repositorio.Received(1).SubstituirAsync(Arg.Is<PosicaoNaB3>(p => p.Data == data), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Arquivo_mais_antigo_ou_vazio_nao_troca_a_posicao_guardada()
    {
        _repositorio.ObterAsync(Arg.Any<CancellationToken>()).Returns(new PosicaoNaB3(Hoje, [Ativo]));

        (await ImportarAsync(Hoje.AddDays(-1), Ativo)).Should().Be(new ResultadoDaPosicao.Invalida(ImportarPosicao.MaisAntiga));
        (await ImportarAsync(Hoje)).Should().Be(new ResultadoDaPosicao.Invalida(ImportarPosicao.SemAtivos));
        await _repositorio.DidNotReceiveWithAnyArgs().SubstituirAsync(default!, default);
    }
}
