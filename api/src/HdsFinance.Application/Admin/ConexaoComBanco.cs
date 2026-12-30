using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

/// <summary>Um lançamento já no nosso sinal: saída negativa. AtualizadoEm é quando o serviço o recebeu ou mudou.</summary>
public sealed record LancamentoLido(string Id, DateOnly Data, decimal Valor, string Descricao, DateTimeOffset AtualizadoEm)
{
    /// <summary>Já aconteceu; os outros estão agendados ou em processamento.</summary>
    public bool Efetivado { get; init; } = true;

    /// <summary>O banco diz que é resgate ou aplicação, mesmo que o texto não diga.</summary>
    public bool DeInvestimento { get; init; }

    /// <summary>A fatura fechada em que a compra entrou.</summary>
    public string? Fatura { get; init; }
}

public sealed record FaturaLida(string Id, DateOnly Vencimento, decimal Total);

public sealed record ContaLida(decimal? Saldo, IReadOnlyList<LancamentoLido> Lancamentos);

public sealed record CartaoLido(IReadOnlyList<LancamentoLido> Lancamentos, IReadOnlyList<FaturaLida> Faturas);

public enum FalhaDoBanco
{
    /// <summary>A pessoa precisa autorizar o banco de novo.</summary>
    AutorizacaoVencida,

    /// <summary>A chave do serviço venceu ou foi trocada.</summary>
    ChaveRecusada,

    /// <summary>O serviço ou o banco não respondeu: passa sozinho.</summary>
    ForaDoAr,
}

public abstract record LeituraDoBanco
{
    /// <summary>Em é quando o banco foi consultado; VenceEm, até quando a autorização vale.</summary>
    public sealed record Lida(DateTimeOffset Em, DateTimeOffset? VenceEm, ContaLida? Conta, CartaoLido? Cartao, IReadOnlyList<AtivoNaB3> Investimentos)
        : LeituraDoBanco;

    public sealed record Falhou(FalhaDoBanco Motivo) : LeituraDoBanco;
}

/// <summary>Porta: lê a conta do dono num serviço de Open Finance que ele autorizou. Só leitura.</summary>
public interface IConexaoComBanco
{
    /// <summary>Falso sem as chaves configuradas: nada é consultado e a tela não mostra nada.</summary>
    bool Configurada { get; }

    Task<LeituraDoBanco> LerAsync(DateOnly desde, CancellationToken cancelamento = default);
}

/// <summary>
/// Inicio é até onde os arquivos já cobriam quando a conexão começou: nada até esse dia é trazido.
/// Ate é o último dia inteiro que já veio.
/// </summary>
public sealed record EstadoDoBanco(DateOnly Inicio, DateTimeOffset? TentativaEm = null, DateTimeOffset? SucessoEm = null, DateOnly? Ate = null,
    DateTimeOffset? BancoLidoEm = null, DateTimeOffset? VenceEm = null, FalhaDoBanco? Problema = null, DateOnly? FaturaQueNaoFechou = null);

/// <summary>Porta: em que pé está a sincronização da conta.</summary>
public interface IRepositorioDoBanco
{
    Task<EstadoDoBanco?> ObterAsync(CancellationToken cancelamento = default);

    Task GuardarAsync(EstadoDoBanco estado, CancellationToken cancelamento = default);
}
