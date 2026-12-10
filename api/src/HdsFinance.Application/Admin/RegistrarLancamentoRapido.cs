using HdsFinance.Application.Extratos;
using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

public abstract record ResultadoDoLancamentoRapido
{
    public sealed record Registrado(TransacaoCategorizada Transacao) : ResultadoDoLancamentoRapido;

    public sealed record Invalido(string Motivo) : ResultadoDoLancamentoRapido;
}

/// <summary>
/// Guarda a compra que o atalho do iPhone avisou, como provisória, com a data de hoje.
/// A categoria é a escolhida da última vez no mesmo lugar; sem ela, valem as regras.
/// </summary>
public sealed class RegistrarLancamentoRapido(IRepositorioDeTransacoes transacoes, Categorizador categorizador, TimeProvider tempo, AvisosDaConta? avisos = null)
{
    private const int TamanhoDoEstabelecimento = 120;

    public async Task<ResultadoDoLancamentoRapido> ExecutarAsync(
        string valor, string estabelecimento, string? cartao, CancellationToken cancelamento = default)
    {
        if (LancamentoRapido.LerValor(valor) is not { } lido)
        {
            return new ResultadoDoLancamentoRapido.Invalido("Valor inválido.");
        }

        if (string.IsNullOrWhiteSpace(estabelecimento))
        {
            return new ResultadoDoLancamentoRapido.Invalido("Estabelecimento vazio.");
        }

        var nome = estabelecimento.Trim();
        nome = nome[..Math.Min(nome.Length, TamanhoDoEstabelecimento)];
        var hoje = DateOnly.FromDateTime(tempo.GetLocalNow().DateTime);
        var guardadas = await transacoes.ListarAsync(cancelamento);
        var escolhida = CategoriaDaUltimaVez(guardadas, nome);

        var lancamento = LancamentoRapido.Criar(hoje, lido, nome, cartao, Guid.NewGuid().ToString("N")) with { Categoria = escolhida };
        await transacoes.AdicionarAsync([lancamento], cancelamento);
        if (avisos is not null)
        {
            await avisos.OrcamentoAsync(guardadas, lancamento, cancelamento);
        }

        return new ResultadoDoLancamentoRapido.Registrado(TransacaoCategorizada.De(lancamento, categorizador));
    }

    internal static string? CategoriaDaUltimaVez(IEnumerable<Transacao> guardadas, string estabelecimento)
    {
        var chave = Categorizador.ChaveDaDescricao(estabelecimento);
        return guardadas
            .Where(t => t.Categoria is not null && Categorizador.ChaveDaDescricao(t.Descricao) == chave)
            .MaxBy(t => t.Data)?.Categoria;
    }
}
