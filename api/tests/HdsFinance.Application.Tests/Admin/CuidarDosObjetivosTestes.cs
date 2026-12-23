using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Domain;

namespace HdsFinance.Application.Tests.Admin;

public class CuidarDosObjetivosTestes
{
    private static readonly Objetivo Viagem = new(1, "Viagem", 1000m, 200m, null, null, TipoDeObjetivo.Viagem);

    [Fact]
    public async Task Cria_com_o_nome_limpo()
    {
        var memoria = new Memoria();

        (await new CuidarDosObjetivos(memoria).CriarAsync(Viagem with { Nome = "  Viagem " })).Should().Be(ResultadoDoObjetivo.Feito);

        memoria.Itens.Should().ContainSingle().Which.Nome.Should().Be("Viagem");
    }

    [Theory]
    [InlineData("", 1000, 0, null)]
    [InlineData("Viagem", 0, 0, null)]
    [InlineData("Viagem", 1000, -1, null)]
    [InlineData("Viagem", 1000, 0, 0)]
    public async Task Recusa_dados_invalidos(string nome, int meta, int guardado, int? porMes)
    {
        var memoria = new Memoria();

        (await new CuidarDosObjetivos(memoria).CriarAsync(Viagem with { Nome = nome, Meta = meta, Guardado = guardado, PorMes = porMes }))
            .Should().Be(ResultadoDoObjetivo.Invalido);

        memoria.Itens.Should().BeEmpty();
    }

    [Fact]
    public async Task Tem_um_limite_por_conta()
    {
        var memoria = new Memoria();
        memoria.Itens.AddRange(Enumerable.Range(1, CuidarDosObjetivos.Limite).Select(id => Viagem with { Id = id }));

        (await new CuidarDosObjetivos(memoria).CriarAsync(Viagem)).Should().Be(ResultadoDoObjetivo.Invalido);
    }

    [Theory]
    [InlineData(1, 300, ResultadoDoObjetivo.Feito, 500)]
    [InlineData(1, -200, ResultadoDoObjetivo.Feito, 0)]
    [InlineData(1, -201, ResultadoDoObjetivo.Invalido, 200)]
    [InlineData(1, 0, ResultadoDoObjetivo.Invalido, 200)]
    [InlineData(9, 300, ResultadoDoObjetivo.NaoEncontrado, 200)]
    public async Task Guardar_soma_ou_tira_sem_ficar_negativo(int id, int valor, ResultadoDoObjetivo esperado, int guardado)
    {
        var memoria = new Memoria();
        memoria.Itens.Add(Viagem);

        (await new CuidarDosObjetivos(memoria).GuardarAsync(id, valor)).Should().Be(esperado);

        memoria.Itens.Single().Guardado.Should().Be(guardado);
    }

    private sealed class Memoria : IRepositorioDeObjetivos
    {
        public List<Objetivo> Itens { get; } = [];

        public Task<IReadOnlyList<Objetivo>> ListarAsync(CancellationToken cancelamento = default) => Task.FromResult<IReadOnlyList<Objetivo>>([.. Itens]);

        public Task AdicionarAsync(Objetivo objetivo, CancellationToken cancelamento = default)
        {
            Itens.Add(objetivo);
            return Task.CompletedTask;
        }

        public Task<bool> AtualizarAsync(Objetivo objetivo, CancellationToken cancelamento = default)
        {
            var indice = Itens.FindIndex(o => o.Id == objetivo.Id);
            if (indice >= 0)
            {
                Itens[indice] = objetivo;
            }

            return Task.FromResult(indice >= 0);
        }

        public Task<bool> RemoverAsync(int id, CancellationToken cancelamento = default) => Task.FromResult(Itens.RemoveAll(o => o.Id == id) > 0);
    }
}
