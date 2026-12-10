using FluentAssertions;
using HdsFinance.Application.Extratos;
using HdsFinance.Domain;
using NSubstitute;

namespace HdsFinance.Application.Tests.Extratos;

public class ImportarExtratoTestes
{
    private static readonly Transacao Salario = new(new DateOnly(2026, 10, 1), 3500m, "Salario", TipoDeTransacao.Comum, "A");
    private static readonly Transacao Mercado = new(new DateOnly(2026, 10, 5), -100m, "Mercado", TipoDeTransacao.Comum, "B");

    private readonly RepositorioFake _repositorio = new();

    private ImportarExtrato CasoDeUsoQueLe(ResultadoDaLeitura resultado)
    {
        var leitor = Substitute.For<ILeitorDeExtrato>();
        leitor.Formato.Returns(FormatoDeExtrato.Ofx);
        leitor.LerAsync(Arg.Any<Stream>(), Arg.Any<CancellationToken>()).Returns(resultado);
        return new ImportarExtrato([leitor], _repositorio);
    }

    [Fact]
    public async Task Grava_as_transacoes_lidas()
    {
        var casoDeUso = CasoDeUsoQueLe(new ResultadoDaLeitura.Sucesso([Salario, Mercado]));

        var resultado = await casoDeUso.ExecutarAsync(Stream.Null, FormatoDeExtrato.Ofx);

        resultado.Should().BeEquivalentTo(new { Novas = 2, Duplicadas = 0 });
        _repositorio.Gravadas.Should().Equal(Salario, Mercado);
    }

    [Fact]
    public async Task Importar_o_mesmo_extrato_duas_vezes_nao_duplica()
    {
        var casoDeUso = CasoDeUsoQueLe(new ResultadoDaLeitura.Sucesso([Salario, Mercado]));

        await casoDeUso.ExecutarAsync(Stream.Null, FormatoDeExtrato.Ofx);
        var segunda = await casoDeUso.ExecutarAsync(Stream.Null, FormatoDeExtrato.Ofx);

        segunda.Should().BeEquivalentTo(new { Novas = 0, Duplicadas = 2 });
        _repositorio.Gravadas.Should().HaveCount(2);
    }

    [Fact]
    public async Task Transacao_repetida_dentro_do_mesmo_arquivo_entra_uma_vez()
    {
        var casoDeUso = CasoDeUsoQueLe(new ResultadoDaLeitura.Sucesso([Salario, Salario]));

        var resultado = await casoDeUso.ExecutarAsync(Stream.Null, FormatoDeExtrato.Ofx);

        resultado.Should().BeEquivalentTo(new { Novas = 1, Duplicadas = 1 });
    }

    [Fact]
    public async Task Duas_cobrancas_iguais_no_mesmo_dia_sem_id_entram_as_duas()
    {
        var pedagio = new Transacao(new DateOnly(2026, 11, 22), -3.65m, "Compra no débito Rodoanel Pedagio", TipoDeTransacao.Comum);
        var casoDeUso = CasoDeUsoQueLe(new ResultadoDaLeitura.Sucesso([pedagio, pedagio]));

        var resultado = await casoDeUso.ExecutarAsync(Stream.Null, FormatoDeExtrato.Ofx);
        var reimportado = await casoDeUso.ExecutarAsync(Stream.Null, FormatoDeExtrato.Ofx);

        resultado.Should().BeEquivalentTo(new { Novas = 2, Duplicadas = 0 });
        reimportado.Should().BeEquivalentTo(new { Novas = 0, Duplicadas = 2 });
    }

    [Fact]
    public async Task Arquivo_invalido_nao_grava_nada()
    {
        var casoDeUso = CasoDeUsoQueLe(new ResultadoDaLeitura.Falha(7, "Valor da transação inválido."));

        var resultado = await casoDeUso.ExecutarAsync(Stream.Null, FormatoDeExtrato.Ofx);

        resultado.Should().Be(new ResultadoDaImportacao.ArquivoInvalido(7, "Valor da transação inválido."));
        _repositorio.Gravadas.Should().BeEmpty();
    }

    [Fact]
    public async Task Formato_sem_leitor_e_recusado()
    {
        var casoDeUso = CasoDeUsoQueLe(new ResultadoDaLeitura.Sucesso([Salario]));

        var resultado = await casoDeUso.ExecutarAsync(Stream.Null, FormatoDeExtrato.Csv);

        resultado.Should().BeOfType<ResultadoDaImportacao.FormatoNaoSuportado>();
    }

    private sealed class RepositorioFake : IRepositorioDeTransacoes
    {
        public List<Transacao> Gravadas { get; } = [];

        public Task<IReadOnlySet<string>> ChavesExistentesAsync(IEnumerable<string> chaves, CancellationToken cancelamento = default) =>
            Task.FromResult<IReadOnlySet<string>>(Gravadas.Select(t => t.ChaveDeDeduplicacao).Intersect(chaves).ToHashSet());

        public Task AdicionarAsync(IReadOnlyCollection<Transacao> transacoes, CancellationToken cancelamento = default)
        {
            Gravadas.AddRange(transacoes);
            return Task.CompletedTask;
        }

        public Task<IReadOnlyList<Transacao>> ListarAsync(CancellationToken cancelamento = default) =>
            Task.FromResult<IReadOnlyList<Transacao>>(Gravadas);

        public Task<bool> RemoverAsync(DateOnly data, decimal valor, string descricao, CancellationToken cancelamento = default) =>
            throw new NotSupportedException();

        public Task<bool> DefinirCategoriaAsync(string chave, string? categoria, CancellationToken cancelamento = default) =>
            throw new NotSupportedException();

        public Task<bool> DefinirOcultaAsync(string chave, bool oculta, CancellationToken cancelamento = default) =>
            throw new NotSupportedException();

        public Task<bool> DefinirOrigemAsync(string chave, string idExterno, DateOnly data, CancellationToken cancelamento = default) =>
            throw new NotSupportedException();

        public Task<int> RemoverMesAsync(MesDeReferencia mes, CancellationToken cancelamento = default) =>
            throw new NotSupportedException();
    }
}

public class ImportarExtratoClassificacaoTestes
{
    [Fact]
    public async Task Classifica_as_transacoes_antes_de_gravar()
    {
        var aplicacao = new Transacao(new DateOnly(2026, 10, 10), -1000m, "Aplicação CDB", TipoDeTransacao.Comum, "C");
        var leitor = Substitute.For<ILeitorDeExtrato>();
        leitor.Formato.Returns(FormatoDeExtrato.Ofx);
        leitor.LerAsync(Arg.Any<Stream>(), Arg.Any<CancellationToken>()).Returns(new ResultadoDaLeitura.Sucesso([aplicacao]));
        var repositorio = Substitute.For<IRepositorioDeTransacoes>();
        repositorio.ChavesExistentesAsync(Arg.Any<IEnumerable<string>>(), Arg.Any<CancellationToken>())
            .Returns(new HashSet<string>());

        await new ImportarExtrato([leitor], repositorio).ExecutarAsync(Stream.Null, FormatoDeExtrato.Ofx);

        await repositorio.Received().AdicionarAsync(
            Arg.Is<IReadOnlyCollection<Transacao>>(ts => ts.Single().Tipo == TipoDeTransacao.MovimentacaoDeInvestimento),
            Arg.Any<CancellationToken>());
    }
}
