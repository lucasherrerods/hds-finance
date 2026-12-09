using System.Net;
using FluentAssertions;
using HdsFinance.Application.Acesso;
using HdsFinance.Infrastructure.Acesso;
using Microsoft.Extensions.Options;

namespace HdsFinance.Infrastructure.Tests.Acesso;

/// <summary>Responde pelo endereço: o token do Google e os dados da conta.</summary>
internal sealed class GoogleDeMentira(HttpStatusCode statusDoToken, string contaJson) : HttpMessageHandler
{
    public List<(HttpRequestMessage Requisicao, string? Corpo)> Recebidas { get; } = [];

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage requisicao, CancellationToken cancelamento)
    {
        Recebidas.Add((requisicao, requisicao.Content is null ? null : await requisicao.Content.ReadAsStringAsync(cancelamento)));
        return requisicao.RequestUri!.AbsoluteUri == ProvedorGoogle.EnderecoDoToken
            ? new HttpResponseMessage(statusDoToken) { Content = new StringContent("{\"access_token\":\"acesso-ficticio\",\"token_type\":\"Bearer\"}") }
            : new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(contaJson) };
    }
}

public class ProvedorGoogleTestes
{
    private static readonly OpcoesDoGoogle Opcoes = new()
    {
        ClientId = "cliente-ficticio.apps.googleusercontent.com",
        ClientSecret = "segredo-ficticio",
        EnderecoDeRetorno = "https://site.exemplo/api/admin/google/retorno",
    };

    private const string ContaVerificada =
        "{\"sub\":\"123\",\"email\":\"ana@exemplo.com\",\"email_verified\":true,\"name\":\"Ana\",\"picture\":\"https://exemplo.com/ana.png\"}";

    private static (ProvedorGoogle Google, GoogleDeMentira Servidor) Montar(HttpStatusCode statusDoToken = HttpStatusCode.OK, string conta = ContaVerificada)
    {
        var servidor = new GoogleDeMentira(statusDoToken, conta);
        return (new ProvedorGoogle(new HttpClient(servidor), Options.Create(Opcoes)), servidor);
    }

    [Fact]
    public void O_endereco_de_entrada_pede_so_email_e_perfil_e_leva_o_estado()
    {
        var endereco = Montar().Google.EnderecoDeEntrada("estado-123");

        endereco.Should().StartWith("https://accounts.google.com/o/oauth2/v2/auth?")
            .And.Contain("client_id=cliente-ficticio.apps.googleusercontent.com")
            .And.Contain("redirect_uri=https%3A%2F%2Fsite.exemplo%2Fapi%2Fadmin%2Fgoogle%2Fretorno")
            .And.Contain("response_type=code")
            .And.Contain("scope=openid%20email%20profile")
            .And.Contain("state=estado-123");
    }

    [Fact]
    public async Task Troca_o_codigo_pelo_token_e_le_a_conta()
    {
        var (google, servidor) = Montar();

        var conta = await google.ConfirmarAsync("codigo-do-retorno");

        conta.Should().Be(new IdentidadeDoGoogle("123", "ana@exemplo.com", "Ana", "https://exemplo.com/ana.png"));
        servidor.Recebidas[0].Corpo.Should().Contain("code=codigo-do-retorno").And.Contain("grant_type=authorization_code")
            .And.Contain("client_secret=segredo-ficticio");
        servidor.Recebidas[1].Requisicao.Headers.Authorization!.ToString().Should().Be("Bearer acesso-ficticio");
    }

    [Fact]
    public async Task Email_nao_verificado_nao_entra()
    {
        var (google, _) = Montar(conta: "{\"sub\":\"123\",\"email\":\"ana@exemplo.com\",\"email_verified\":false,\"name\":\"Ana\"}");

        (await google.ConfirmarAsync("codigo")).Should().BeNull();
    }

    [Fact]
    public async Task Codigo_recusado_pelo_google_nao_entra()
    {
        var (google, _) = Montar(HttpStatusCode.BadRequest);

        (await google.ConfirmarAsync("codigo")).Should().BeNull();
    }

    [Fact]
    public async Task Sem_nome_usa_o_email()
    {
        var (google, _) = Montar(conta: "{\"sub\":\"123\",\"email\":\"ana@exemplo.com\",\"email_verified\":true}");

        (await google.ConfirmarAsync("codigo"))!.Nome.Should().Be("ana@exemplo.com");
    }
}
