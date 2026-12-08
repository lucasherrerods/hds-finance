using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Domain;
using NSubstitute;

namespace HdsFinance.Application.Tests.Admin;

public class DefinirRecorrenteTestes
{
    private readonly IRepositorioDeRecorrentes _repositorio = Substitute.For<IRepositorioDeRecorrentes>();

    [Fact]
    public async Task Guarda_a_decisao_com_a_descricao_sem_espacos_nas_pontas()
    {
        var resultado = await new DefinirRecorrente(_repositorio).ExecutarAsync(new RecorrenteDefinida("  Aluguel Exemplo ", false, 1500m, 5));

        resultado.Should().Be(ResultadoDoRecorrente.Definido);
        await _repositorio.Received(1).DefinirAsync(new RecorrenteDefinida("Aluguel Exemplo", false, 1500m, 5), Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData("", 10, 5)]
    [InlineData("Aluguel", -1, 5)]
    [InlineData("Aluguel", 10, 0)]
    [InlineData("Aluguel", 10, 32)]
    public async Task Recusa_descricao_vazia_valor_negativo_e_dia_fora_do_mes(string descricao, int valor, int dia)
    {
        var resultado = await new DefinirRecorrente(_repositorio).ExecutarAsync(new RecorrenteDefinida(descricao, false, valor, dia));

        resultado.Should().Be(ResultadoDoRecorrente.Invalido);
        await _repositorio.DidNotReceiveWithAnyArgs().DefinirAsync(default!);
    }

    [Fact]
    public async Task Remove_pela_descricao_normalizada()
    {
        _repositorio.RemoverAsync(new RecorrenteDefinida("ebn spotify").Chave, Arg.Any<CancellationToken>()).Returns(true);

        (await new DefinirRecorrente(_repositorio).RemoverAsync("EBN Spotify")).Should().Be(ResultadoDoRecorrente.Definido);
        (await new DefinirRecorrente(_repositorio).RemoverAsync("outra")).Should().Be(ResultadoDoRecorrente.NaoEncontrado);
    }
}
