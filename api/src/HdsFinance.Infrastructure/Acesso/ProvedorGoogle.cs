using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using HdsFinance.Application.Acesso;
using Microsoft.Extensions.Options;

namespace HdsFinance.Infrastructure.Acesso;

/// <summary>O cliente OAuth criado no Google Cloud. O segredo vem de variável de ambiente ou `dotnet user-secrets`.</summary>
public sealed class OpcoesDoGoogle
{
    public const string Secao = "Google";

    public string? ClientId { get; set; }

    public string? ClientSecret { get; set; }

    /// <summary>O endereço cadastrado no Google, pelo domínio do site: a Vercel repassa /api para a api.</summary>
    public string? EnderecoDeRetorno { get; set; }

    /// <summary>Para onde voltar depois do login. Vazio em produção, onde o front e a api dividem o domínio; no desenvolvimento, o Vite.</summary>
    public string EnderecoDoSite { get; set; } = string.Empty;

    public bool Configurado =>
        !string.IsNullOrWhiteSpace(ClientId) && !string.IsNullOrWhiteSpace(ClientSecret) && !string.IsNullOrWhiteSpace(EnderecoDeRetorno);
}

/// <summary>
/// Login do Google pelo fluxo de código: o navegador só vê o código, e a troca pelo token acontece aqui, com o segredo.
/// Pede só e-mail e perfil. O token do Google é usado uma vez para ler a conta e não é guardado.
/// </summary>
public sealed class ProvedorGoogle(HttpClient cliente, IOptions<OpcoesDoGoogle> opcoes) : IProvedorDeIdentidade
{
    public const string EnderecoDeAutorizacao = "https://accounts.google.com/o/oauth2/v2/auth";
    public const string EnderecoDoToken = "https://oauth2.googleapis.com/token";
    public const string EnderecoDaConta = "https://openidconnect.googleapis.com/v1/userinfo";

    private sealed record Token([property: JsonPropertyName("access_token")] string? Acesso);

    private sealed record Conta(
        [property: JsonPropertyName("sub")] string? Sub,
        [property: JsonPropertyName("email")] string? Email,
        [property: JsonPropertyName("email_verified")] bool? Verificado,
        [property: JsonPropertyName("name")] string? Nome,
        [property: JsonPropertyName("picture")] string? Foto);

    public string EnderecoDeEntrada(string estado)
    {
        var o = opcoes.Value;
        var parametros = new Dictionary<string, string>
        {
            ["client_id"] = o.ClientId ?? string.Empty,
            ["redirect_uri"] = o.EnderecoDeRetorno ?? string.Empty,
            ["response_type"] = "code",
            ["scope"] = "openid email profile",
            ["state"] = estado,
            ["prompt"] = "select_account",
        };
        return $"{EnderecoDeAutorizacao}?{string.Join('&', parametros.Select(p => $"{p.Key}={Uri.EscapeDataString(p.Value)}"))}";
    }

    public async Task<IdentidadeDoGoogle?> ConfirmarAsync(string codigo, CancellationToken cancelamento = default)
    {
        var o = opcoes.Value;
        try
        {
            using var troca = await cliente.PostAsync(EnderecoDoToken, new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["code"] = codigo,
                ["client_id"] = o.ClientId ?? string.Empty,
                ["client_secret"] = o.ClientSecret ?? string.Empty,
                ["redirect_uri"] = o.EnderecoDeRetorno ?? string.Empty,
                ["grant_type"] = "authorization_code",
            }), cancelamento);
            if (!troca.IsSuccessStatusCode || await troca.Content.ReadFromJsonAsync<Token>(cancelamento) is not { Acesso: { Length: > 0 } acesso })
            {
                return null;
            }

            using var pedido = new HttpRequestMessage(HttpMethod.Get, EnderecoDaConta);
            pedido.Headers.Authorization = new AuthenticationHeaderValue("Bearer", acesso);
            using var resposta = await cliente.SendAsync(pedido, cancelamento);
            if (!resposta.IsSuccessStatusCode
                || await resposta.Content.ReadFromJsonAsync<Conta>(cancelamento) is not { Sub: { Length: > 0 } sub, Email: { Length: > 0 } email, Verificado: true } conta)
            {
                return null;
            }

            return new IdentidadeDoGoogle(sub, email, string.IsNullOrWhiteSpace(conta.Nome) ? email : conta.Nome, conta.Foto);
        }
        catch (Exception erro) when (erro is HttpRequestException or System.Text.Json.JsonException or TaskCanceledException)
        {
            return null;
        }
    }
}
