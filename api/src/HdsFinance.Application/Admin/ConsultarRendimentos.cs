using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

public sealed record PosicaoComRendimentos(PosicaoNaB3 Posicao, Rendimentos Rendimentos);

/// <summary>A posição da conta com quanto cada ativo rendeu, e o que a pessoa informa quando os arquivos não bastam.</summary>
public sealed class ConsultarRendimentos(IRepositorioDePosicao repositorio)
{
    private const decimal Maximo = 1_000_000_000m;

    public async Task<PosicaoComRendimentos?> ExecutarAsync(IEnumerable<TransacaoCategorizada> transacoes, CancellationToken cancelamento = default) =>
        await repositorio.ObterAsync(cancelamento) is { } posicao
            ? new PosicaoComRendimentos(posicao, Rendimentos.De(posicao, await repositorio.CustosAsync(cancelamento), transacoes))
            : null;

    /// <summary>Preço médio na bolsa, total aplicado na renda fixa. Falso quando o valor não serve ou o ativo não está na posição.</summary>
    public async Task<bool> InformarAsync(string? chave, decimal? valor, CancellationToken cancelamento = default)
    {
        if (valor is <= 0 or > Maximo || await repositorio.ObterAsync(cancelamento) is not { } posicao || posicao.Ativos.All(a => a.Chave != chave))
        {
            return false;
        }

        await repositorio.InformarCustoAsync(chave!, valor, cancelamento);
        return true;
    }
}
