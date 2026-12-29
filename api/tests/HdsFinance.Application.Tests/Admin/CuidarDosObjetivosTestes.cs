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

    [Fact]
    public async Task O_mesmo_titulo_nao_conta_em_dois_objetivos_e_as_partes_da_renda_fixa_nao_passam_de_cem()
    {
        var memoria = new Memoria();
        memoria.Itens.Add(Viagem with { Titulos = ["CDB1"], PercentualDaRendaFixa = 60 });
        var cuidar = new CuidarDosObjetivos(memoria);
        var carro = Viagem with { Id = 2, Nome = "Carro" };

        (await cuidar.CriarAsync(carro with { Titulos = ["CDB1"] })).Should().Be(ResultadoDoObjetivo.TituloEmUso);
        (await cuidar.CriarAsync(carro with { PercentualDaRendaFixa = 41 })).Should().Be(ResultadoDoObjetivo.PassaDaRendaFixa);
        (await cuidar.CriarAsync(carro with { Titulos = ["CDB2"], PercentualDaRendaFixa = 40 })).Should().Be(ResultadoDoObjetivo.Feito);
        (await cuidar.MudarAsync(memoria.Itens[0] with { Nome = "Férias" })).Should().Be(ResultadoDoObjetivo.Feito);
        (await cuidar.GuardarAsync(1, 100m)).Should().Be(ResultadoDoObjetivo.Invalido);
    }

    [Theory]
    [InlineData("https://exemplo.com/carro?id=1", ResultadoDoObjetivo.Feito)]
    [InlineData("javascript:alert(1)", ResultadoDoObjetivo.Invalido)]
    [InlineData("exemplo.com", ResultadoDoObjetivo.Invalido)]
    public async Task So_guarda_link_da_web(string endereco, ResultadoDoObjetivo esperado) =>
        (await new CuidarDosObjetivos(new Memoria()).CriarAsync(Viagem with { Links = [new LinkDoObjetivo(endereco, " Prata ")] })).Should().Be(esperado);

    [Theory]
    [InlineData("data:image/jpeg;base64,AAAA", ResultadoDoObjetivo.Feito)]
    [InlineData("data:image/svg+xml;base64,AAAA", ResultadoDoObjetivo.Invalido)]
    [InlineData("data:image/jpeg;base64,<script>", ResultadoDoObjetivo.Invalido)]
    [InlineData("https://exemplo.com/foto.jpg", ResultadoDoObjetivo.Invalido)]
    public async Task A_foto_do_link_e_so_jpeg_dentro_do_proprio_objetivo(string foto, ResultadoDoObjetivo esperado)
    {
        var memoria = new Memoria();

        (await new CuidarDosObjetivos(memoria).CriarAsync(Viagem with { Links = [new LinkDoObjetivo("https://exemplo.com", null, foto)] })).Should().Be(esperado);

        memoria.Itens.SelectMany(o => o.Links).Select(l => l.Foto).Should().Equal(esperado == ResultadoDoObjetivo.Feito ? [foto] : []);
    }

    [Fact]
    public async Task Foto_grande_demais_e_recusada() =>
        (await new CuidarDosObjetivos(new Memoria()).CriarAsync(Viagem with { Links = [new LinkDoObjetivo("https://exemplo.com", null, "data:image/jpeg;base64," + new string('A', CuidarDosObjetivos.TamanhoDaFoto))] }))
            .Should().Be(ResultadoDoObjetivo.Invalido);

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
