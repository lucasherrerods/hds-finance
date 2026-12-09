using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace HdsFinance.Application.Acesso;

/// <summary>O e-mail de quem já usava a área admin antes das contas. Ao entrar pela primeira vez, herda aqueles dados.</summary>
public sealed record ConfiguracaoDoDono(string? Email);

/// <summary>Porta: o login do Google (OAuth com código de autorização).</summary>
public interface IProvedorDeIdentidade
{
    /// <summary>Para onde mandar o navegador, levando o estado que volta no retorno.</summary>
    string EnderecoDeEntrada(string estado);

    /// <summary>Troca o código do retorno pela conta. Nulo se o Google não confirma ou se o e-mail não é verificado.</summary>
    Task<IdentidadeDoGoogle?> ConfirmarAsync(string codigo, CancellationToken cancelamento = default);
}

/// <summary>Estado vai num cookie do navegador e confere com o que volta do Google, contra login forjado.</summary>
public sealed record InicioDoLogin(string Endereco, string Estado);

public abstract record ResultadoDoLogin
{
    public sealed record Entrou(Usuario Usuario, string Sessao) : ResultadoDoLogin;

    public sealed record Recusado : ResultadoDoLogin;
}

/// <summary>
/// Entrada com a conta do Google. Estado e sessão são tokens assinados que ficam no navegador:
/// o servidor não guarda sessão. A sessão leva só o id da conta.
/// </summary>
public sealed class AcessoComGoogle(
    IProvedorDeIdentidade google, IRepositorioDeUsuarios usuarios, IAssinador assinador, ConfiguracaoDoDono dono, TimeProvider tempo)
{
    public static readonly TimeSpan ValidadeDoEstado = TimeSpan.FromMinutes(10);
    public static readonly TimeSpan ValidadeDaSessao = TimeSpan.FromDays(7);

    public InicioDoLogin Iniciar()
    {
        var valor = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(24));
        return new InicioDoLogin(google.EnderecoDeEntrada(valor), Token("estado", valor, ValidadeDoEstado));
    }

    public async Task<ResultadoDoLogin> ConcluirAsync(string? codigo, string? estadoRecebido, string? estadoDoCookie, CancellationToken cancelamento = default)
    {
        if (string.IsNullOrEmpty(codigo) || string.IsNullOrEmpty(estadoRecebido) || estadoDoCookie is null
            || Ler(estadoDoCookie, "estado") is not { } esperado
            || !CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(esperado), Encoding.UTF8.GetBytes(estadoRecebido))
            || await google.ConfirmarAsync(codigo, cancelamento) is not { } identidade)
        {
            return new ResultadoDoLogin.Recusado();
        }

        var entrada = await usuarios.EntrarAsync(identidade, cancelamento);
        if (entrada.Novo && dono.Email is { Length: > 0 } email && Normalizar(email) == Normalizar(entrada.Usuario.Email))
        {
            await usuarios.AdotarDadosSemDonoAsync(entrada.Usuario.Id, cancelamento);
        }

        return new ResultadoDoLogin.Entrou(entrada.Usuario, Token("sessao", entrada.Usuario.Id.ToString("N"), ValidadeDaSessao));
    }

    /// <summary>O id da conta da sessão, ou nulo se ela não vale.</summary>
    public Guid? AbrirSessao(string? sessao) =>
        sessao is not null && Ler(sessao, "sessao") is { } id && Guid.TryParseExact(id, "N", out var usuario) ? usuario : null;

    private string Token(string tipo, string valor, TimeSpan validade) => assinador.Assinar(string.Join(
        '|', tipo, valor, tempo.GetUtcNow().Add(validade).ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture), Guid.NewGuid().ToString("N")));

    private string? Ler(string token, string tipo) =>
        assinador.Abrir(token)?.Split('|') is [var t, var valor, var expira, _] && t == tipo
        && long.TryParse(expira, NumberStyles.None, CultureInfo.InvariantCulture, out var segundos)
        && DateTimeOffset.FromUnixTimeSeconds(segundos) >= tempo.GetUtcNow()
            ? valor
            : null;

    private static string Normalizar(string email) => email.Trim().ToLowerInvariant();
}
