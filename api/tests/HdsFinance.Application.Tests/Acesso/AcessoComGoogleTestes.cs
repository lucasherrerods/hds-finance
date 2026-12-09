using FluentAssertions;
using HdsFinance.Application.Acesso;
using Microsoft.Extensions.Time.Testing;

namespace HdsFinance.Application.Tests.Acesso;

public class AcessoComGoogleTestes
{
    private static readonly IdentidadeDoGoogle Ana = new("google-ana", "Ana@Exemplo.com", "Ana", "https://exemplo.com/ana.png");

    private readonly GoogleFalso _google = new();
    private readonly UsuariosFalsos _usuarios = new();
    private readonly FakeTimeProvider _tempo = new(new DateTimeOffset(2026, 12, 9, 12, 0, 0, TimeSpan.Zero));

    private AcessoComGoogle Acesso(string? dono = null) => new(_google, _usuarios, new AssinadorFalso(), new ConfiguracaoDoDono(dono), _tempo);

    private static string EstadoDa(string endereco) => endereco[(endereco.IndexOf("state=", StringComparison.Ordinal) + 6)..];

    [Fact]
    public async Task Volta_do_google_com_o_mesmo_estado_e_abre_a_sessao_da_conta()
    {
        _google.Codigos["codigo"] = Ana;
        var acesso = Acesso();
        var inicio = acesso.Iniciar();

        var resultado = await acesso.ConcluirAsync("codigo", EstadoDa(inicio.Endereco), inicio.Estado);

        var entrou = resultado.Should().BeOfType<ResultadoDoLogin.Entrou>().Subject;
        entrou.Usuario.Email.Should().Be("ana@exemplo.com");
        acesso.AbrirSessao(entrou.Sessao).Should().Be(entrou.Usuario.Id);
    }

    [Theory]
    [InlineData("outro-estado")]
    [InlineData("")]
    public async Task Estado_diferente_do_cookie_e_recusado(string estado)
    {
        _google.Codigos["codigo"] = Ana;
        var acesso = Acesso();
        var inicio = acesso.Iniciar();

        (await acesso.ConcluirAsync("codigo", estado, inicio.Estado)).Should().BeOfType<ResultadoDoLogin.Recusado>();
        (await acesso.ConcluirAsync("codigo", EstadoDa(inicio.Endereco), null)).Should().BeOfType<ResultadoDoLogin.Recusado>();
        _usuarios.PorGoogle.Should().BeEmpty();
    }

    [Fact]
    public async Task Estado_vencido_ou_codigo_que_o_google_nao_confirma_e_recusado()
    {
        _google.Codigos["codigo"] = Ana;
        var acesso = Acesso();
        var inicio = acesso.Iniciar();

        (await acesso.ConcluirAsync("errado", EstadoDa(inicio.Endereco), inicio.Estado)).Should().BeOfType<ResultadoDoLogin.Recusado>();
        _tempo.Advance(AcessoComGoogle.ValidadeDoEstado + TimeSpan.FromSeconds(1));
        (await acesso.ConcluirAsync("codigo", EstadoDa(inicio.Endereco), inicio.Estado)).Should().BeOfType<ResultadoDoLogin.Recusado>();
    }

    [Fact]
    public async Task O_dono_herda_os_dados_de_antes_das_contas_so_na_primeira_entrada()
    {
        _google.Codigos["codigo"] = Ana;
        var acesso = Acesso(dono: " ana@exemplo.com");

        var inicio = acesso.Iniciar();
        var primeira = (ResultadoDoLogin.Entrou)await acesso.ConcluirAsync("codigo", EstadoDa(inicio.Endereco), inicio.Estado);
        inicio = acesso.Iniciar();
        await acesso.ConcluirAsync("codigo", EstadoDa(inicio.Endereco), inicio.Estado);

        _usuarios.Adotaram.Should().Equal(primeira.Usuario.Id);
    }

    [Fact]
    public async Task Outra_conta_nao_herda_nada()
    {
        _google.Codigos["codigo"] = Ana;
        var acesso = Acesso(dono: "dono@exemplo.com");
        var inicio = acesso.Iniciar();

        await acesso.ConcluirAsync("codigo", EstadoDa(inicio.Endereco), inicio.Estado);

        _usuarios.Adotaram.Should().BeEmpty();
    }

    [Fact]
    public async Task Sessao_vencida_inventada_ou_o_estado_no_lugar_dela_nao_abre()
    {
        _google.Codigos["codigo"] = Ana;
        var acesso = Acesso();
        var inicio = acesso.Iniciar();
        var entrou = (ResultadoDoLogin.Entrou)await acesso.ConcluirAsync("codigo", EstadoDa(inicio.Endereco), inicio.Estado);

        acesso.AbrirSessao(inicio.Estado).Should().BeNull();
        acesso.AbrirSessao("ok:sessao|nao-e-guid|9999999999|x").Should().BeNull();
        acesso.AbrirSessao(null).Should().BeNull();
        _tempo.Advance(AcessoComGoogle.ValidadeDaSessao + TimeSpan.FromSeconds(1));
        acesso.AbrirSessao(entrou.Sessao).Should().BeNull();
    }
}
