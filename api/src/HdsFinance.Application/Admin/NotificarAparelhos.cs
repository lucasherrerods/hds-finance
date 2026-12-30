namespace HdsFinance.Application.Admin;

/// <summary>Um navegador que aceitou receber notificações: o endereço no serviço de push dele e as chaves que cifram o aviso.</summary>
public sealed record Aparelho(string Endereco, string ChavePublica, string Segredo);

public sealed record AparelhoSalvo(Aparelho Aparelho, DateTimeOffset CriadoEm);

/// <summary>O que aparece na tela bloqueada: nunca traz valores. A página é a que abre ao tocar.</summary>
public sealed record Aviso(string Titulo, string Texto, string Pagina);

/// <summary>Cada tipo pode ser desligado pela conta, e vale para todos os aparelhos dela.</summary>
public enum TipoDeAviso
{
    Limite,
    Dia,
    Semana,
    Fechamento,
    Manha,

    /// <summary>A conexão com o banco parou e só a pessoa resolve.</summary>
    Banco,
}

/// <summary>O dia a que se refere o último aviso de um tipo que já saiu.</summary>
public sealed record AvisoEnviado(TipoDeAviso Tipo, DateOnly Dia);

/// <summary>Porta: o que já foi avisado, para o agendador poder tentar várias vezes sem repetir.</summary>
public interface IRegistroDeAvisos
{
    Task<IReadOnlyList<AvisoEnviado>> ListarAsync(CancellationToken cancelamento = default);

    Task MarcarAsync(AvisoEnviado aviso, CancellationToken cancelamento = default);
}

/// <summary>Porta: os avisos que a conta não quer. Começam todos ligados.</summary>
public interface IRepositorioDeAvisosDesligados
{
    Task<IReadOnlyList<TipoDeAviso>> ListarAsync(CancellationToken cancelamento = default);

    Task DefinirAsync(TipoDeAviso tipo, bool ligado, CancellationToken cancelamento = default);
}

public enum EntregaDoAviso
{
    Entregue,

    /// <summary>A pessoa tirou a permissão ou desinstalou: o endereço não vale mais.</summary>
    Expirado,
    Falhou,
}

/// <summary>Porta: entrega um aviso num aparelho pelo serviço de push do navegador.</summary>
public interface ICanalDePush
{
    /// <summary>A chave com que o navegador aceita os avisos deste servidor. Nula quando não há chaves configuradas.</summary>
    string? ChavePublica { get; }

    /// <summary>Só serviços de push conhecidos e chaves válidas: o servidor chama o endereço que a pessoa manda.</summary>
    bool Aceita(Aparelho aparelho);

    Task<EntregaDoAviso> EnviarAsync(Aparelho aparelho, Aviso aviso, CancellationToken cancelamento = default);
}

/// <summary>Porta: os aparelhos da conta, do mais antigo ao mais novo.</summary>
public interface IRepositorioDeAparelhos
{
    Task<IReadOnlyList<AparelhoSalvo>> ListarAsync(CancellationToken cancelamento = default);

    /// <summary>Guardar o mesmo endereço de novo só atualiza as chaves.</summary>
    Task GuardarAsync(Aparelho aparelho, DateTimeOffset em, CancellationToken cancelamento = default);

    Task RemoverAsync(string endereco, CancellationToken cancelamento = default);
}

/// <summary>Os aparelhos que a conta escolheu avisar, e o envio para todos eles.</summary>
public sealed class NotificarAparelhos(IRepositorioDeAparelhos aparelhos, ICanalDePush canal, TimeProvider tempo)
{
    /// <summary>Passando disso, o mais antigo dá lugar ao novo.</summary>
    public const int Limite = 10;

    private static readonly Aviso Confirmacao = new("Notificações ativadas", "Os avisos da sua conta chegam aqui.", "/painel");

    private static readonly Aviso Teste = new("Teste", "Se você está vendo isto, os avisos chegam neste aparelho.", "/painel/perfil");

    public string? ChavePublica => canal.ChavePublica;

    public async Task<IReadOnlyList<string>> EnderecosAsync(CancellationToken cancelamento = default) =>
        (await aparelhos.ListarAsync(cancelamento)).Select(a => a.Aparelho.Endereco).ToList();

    /// <summary>Guarda o aparelho e manda um aviso de confirmação. Falso se ele não é aceito ou se o push está desligado.</summary>
    public async Task<bool> AtivarAsync(Aparelho aparelho, CancellationToken cancelamento = default)
    {
        if (canal.ChavePublica is null || !canal.Aceita(aparelho))
        {
            return false;
        }

        await aparelhos.GuardarAsync(aparelho, tempo.GetUtcNow(), cancelamento);
        var salvos = await aparelhos.ListarAsync(cancelamento);
        foreach (var antigo in salvos.Where(a => a.Aparelho.Endereco != aparelho.Endereco).Take(salvos.Count - Limite))
        {
            await aparelhos.RemoverAsync(antigo.Aparelho.Endereco, cancelamento);
        }

        await canal.EnviarAsync(aparelho, Confirmacao, cancelamento);
        return true;
    }

    /// <summary>Falso quando nenhum aparelho recebeu.</summary>
    public Task<bool> TestarAsync(CancellationToken cancelamento = default) => EnviarAsync(Teste, cancelamento);

    public Task DesativarAsync(string endereco, CancellationToken cancelamento = default) => aparelhos.RemoverAsync(endereco, cancelamento);

    public async Task<bool> TemAparelhoAsync(CancellationToken cancelamento = default) =>
        canal.ChavePublica is not null && (await aparelhos.ListarAsync(cancelamento)).Count > 0;

    /// <summary>Verdadeiro se chegou a pelo menos um aparelho. Os que não valem mais são esquecidos.</summary>
    public async Task<bool> EnviarAsync(Aviso aviso, CancellationToken cancelamento = default)
    {
        if (canal.ChavePublica is null)
        {
            return false;
        }

        var salvos = await aparelhos.ListarAsync(cancelamento);
        var entregas = await Task.WhenAll(salvos.Select(async a =>
            (a.Aparelho.Endereco, Entrega: await canal.EnviarAsync(a.Aparelho, aviso, cancelamento))));
        foreach (var (endereco, _) in entregas.Where(e => e.Entrega == EntregaDoAviso.Expirado))
        {
            await aparelhos.RemoverAsync(endereco, cancelamento);
        }

        return entregas.Any(e => e.Entrega == EntregaDoAviso.Entregue);
    }
}
