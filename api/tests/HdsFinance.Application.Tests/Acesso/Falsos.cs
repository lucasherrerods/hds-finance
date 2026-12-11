using HdsFinance.Application.Acesso;
using HdsFinance.Application.Admin;

namespace HdsFinance.Application.Tests.Acesso;

/// <summary>Assina só marcando o texto: o suficiente para testar o fluxo sem criptografia.</summary>
internal sealed class AssinadorFalso : IAssinador
{
    public string Assinar(string conteudo) => $"ok:{conteudo}";

    public string? Abrir(string token) => token.StartsWith("ok:", StringComparison.Ordinal) ? token[3..] : null;

    public string Resumir(string texto) =>
        Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(texto)));
}

internal sealed class EnvioFalso : IEnvioDeEmail
{
    public List<EmailParaEnviar> Enviados { get; } = [];

    public ResultadoDoEnvio Resposta { get; set; } = new ResultadoDoEnvio.Enviado();

    public Task<ResultadoDoEnvio> EnviarAsync(EmailParaEnviar email, CancellationToken cancelamento = default)
    {
        Enviados.Add(email);
        return Task.FromResult(Resposta);
    }
}

internal sealed class GoogleFalso : IProvedorDeIdentidade
{
    public Dictionary<string, IdentidadeDoGoogle> Codigos { get; } = [];

    public string EnderecoDeEntrada(string estado) => $"https://google.exemplo/entrar?state={estado}";

    public Task<IdentidadeDoGoogle?> ConfirmarAsync(string codigo, CancellationToken cancelamento = default) =>
        Task.FromResult(Codigos.GetValueOrDefault(codigo));
}

internal sealed class UsuariosFalsos : IRepositorioDeUsuarios
{
    public Dictionary<string, Usuario> PorGoogle { get; } = [];

    public List<Guid> Adotaram { get; } = [];

    public List<Guid> Apagados { get; } = [];

    public Task<Entrada> EntrarAsync(IdentidadeDoGoogle identidade, CancellationToken cancelamento = default)
    {
        var novo = !PorGoogle.TryGetValue(identidade.Sub, out var existente);
        var usuario = new Usuario(existente?.Id ?? Guid.NewGuid(), identidade.Email.Trim().ToLowerInvariant(), identidade.Nome, identidade.Foto, existente?.Desde ?? new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero));
        PorGoogle[identidade.Sub] = usuario;
        return Task.FromResult(new Entrada(usuario, novo));
    }

    public Task<Usuario?> ObterAsync(Guid id, CancellationToken cancelamento = default) =>
        Task.FromResult(PorGoogle.Values.FirstOrDefault(u => u.Id == id));

    public Task<Usuario?> PorEmailAsync(string email, CancellationToken cancelamento = default) =>
        Task.FromResult(PorGoogle.Values.FirstOrDefault(u => u.Email == email.Trim().ToLowerInvariant()));

    public Task<IReadOnlyList<Guid>> ComAparelhosAsync(CancellationToken cancelamento = default) =>
        Task.FromResult<IReadOnlyList<Guid>>([]);

    public Task AdotarDadosSemDonoAsync(Guid id, CancellationToken cancelamento = default)
    {
        Adotaram.Add(id);
        return Task.CompletedTask;
    }

    public Task ApagarAsync(Guid id, CancellationToken cancelamento = default)
    {
        Apagados.Add(id);
        foreach (var chave in PorGoogle.Where(p => p.Value.Id == id).Select(p => p.Key).ToList())
        {
            PorGoogle.Remove(chave);
        }

        return Task.CompletedTask;
    }
}
