namespace HdsFinance.Application.Acesso;

/// <summary>Quem entrou com o Google. Só isto é guardado da conta: e-mail, nome e o endereço da foto.</summary>
/// <param name="Desde">Quando a pessoa entrou pela primeira vez.</param>
public sealed record Usuario(Guid Id, string Email, string Nome, string? Foto, DateTimeOffset Desde);

/// <summary>O que o Google confirma de quem entrou. O Sub é o id estável da conta no Google.</summary>
public sealed record IdentidadeDoGoogle(string Sub, string Email, string Nome, string? Foto);

public sealed record Entrada(Usuario Usuario, bool Novo);

/// <summary>
/// De quem são os dados desta requisição. Começa sem ninguém: os repositórios só enxergam as linhas desse usuário,
/// e as gravadas ganham o id dele.
/// </summary>
public sealed class UsuarioAtual
{
    public Guid Id { get; private set; }

    public bool Definido { get; private set; }

    /// <summary>O dono do projeto: só ele usa os canais que são dele, como o Telegram.</summary>
    public bool Dono { get; private set; }

    /// <summary>
    /// O e-mail sai pelo Resend sem domínio verificado, que só entrega para o dono. Sem conta definida
    /// (a Cli antes da primeira entrada, os testes), vale como dono.
    /// </summary>
    public bool RecebeEmail => !Definido || Dono;

    public void Definir(Guid id, bool dono = false)
    {
        Id = id;
        Definido = true;
        Dono = dono;
    }
}

/// <summary>Porta: as contas de quem entra.</summary>
public interface IRepositorioDeUsuarios
{
    /// <summary>Cria a conta na primeira entrada; nas outras, atualiza nome, e-mail e foto.</summary>
    Task<Entrada> EntrarAsync(IdentidadeDoGoogle identidade, CancellationToken cancelamento = default);

    Task<Usuario?> ObterAsync(Guid id, CancellationToken cancelamento = default);

    Task<Usuario?> PorEmailAsync(string email, CancellationToken cancelamento = default);

    /// <summary>As contas que ativaram as notificações em algum aparelho.</summary>
    Task<IReadOnlyList<Guid>> ComAparelhosAsync(CancellationToken cancelamento = default);

    /// <summary>Os dados gravados antes de existirem contas passam para este usuário.</summary>
    Task AdotarDadosSemDonoAsync(Guid id, CancellationToken cancelamento = default);

    /// <summary>Apaga a conta e tudo o que ela guardou.</summary>
    Task ApagarAsync(Guid id, CancellationToken cancelamento = default);
}
