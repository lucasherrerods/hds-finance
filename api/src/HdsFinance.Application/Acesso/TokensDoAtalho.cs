using System.Security.Cryptography;
using System.Text;

namespace HdsFinance.Application.Acesso;

public sealed record TokenDoAtalho(int Id, string Nome, DateTimeOffset CriadoEm, DateTimeOffset? UsadoEm);

/// <summary>O token aparece uma vez só, na criação; depois disso, só o nome e as datas.</summary>
public sealed record TokenCriado(TokenDoAtalho Dados, string Token);

/// <summary>Porta: os tokens dos atalhos, guardados só pelo resumo.</summary>
public interface IRepositorioDeTokens
{
    Task<int> CriarAsync(string nome, string resumo, DateTimeOffset em, CancellationToken cancelamento = default);

    Task<IReadOnlyList<TokenDoAtalho>> ListarAsync(CancellationToken cancelamento = default);

    Task<bool> RevogarAsync(int id, CancellationToken cancelamento = default);

    /// <summary>Anota o uso e diz de quem é o token; nulo se o resumo não existe.</summary>
    Task<Guid?> UsarAsync(string resumo, DateTimeOffset em, CancellationToken cancelamento = default);
}

/// <summary>
/// Acesso do atalho do iPhone, que não consegue usar o login por código nem o cookie da sessão.
/// Cada token é de uma conta, só registra compras e lê o resumo dela, e pode ser revogado no painel. O banco guarda só o SHA-256:
/// com 256 bits aleatórios, o resumo não serve para descobrir o token.
/// </summary>
public sealed class TokensDoAtalho(IRepositorioDeTokens repositorio, TimeProvider tempo)
{
    public const string Prefixo = "hds_";
    private const int TamanhoDoNome = 40;

    /// <summary>Nulo quando já existe um token: para trocar, revoga o atual antes.</summary>
    public async Task<TokenCriado?> CriarAsync(string nome, CancellationToken cancelamento = default)
    {
        if ((await repositorio.ListarAsync(cancelamento)).Count > 0)
        {
            return null;
        }

        var limpo = string.IsNullOrWhiteSpace(nome) ? "Atalho" : nome.Trim();
        limpo = limpo[..Math.Min(limpo.Length, TamanhoDoNome)];
        var token = Prefixo + Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+', '-').Replace('/', '_');
        var agora = tempo.GetUtcNow();
        var id = await repositorio.CriarAsync(limpo, Resumo(token), agora, cancelamento);
        return new TokenCriado(new TokenDoAtalho(id, limpo, agora, null), token);
    }

    public Task<IReadOnlyList<TokenDoAtalho>> ListarAsync(CancellationToken cancelamento = default) => repositorio.ListarAsync(cancelamento);

    public Task<bool> RevogarAsync(int id, CancellationToken cancelamento = default) => repositorio.RevogarAsync(id, cancelamento);

    /// <summary>De quem é o token, ou nulo se ele não vale.</summary>
    public async Task<Guid?> DonoAsync(string token, CancellationToken cancelamento = default) =>
        token.StartsWith(Prefixo, StringComparison.Ordinal) ? await repositorio.UsarAsync(Resumo(token), tempo.GetUtcNow(), cancelamento) : null;

    private static string Resumo(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
