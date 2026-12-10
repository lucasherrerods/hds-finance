using HdsFinance.Application.Extratos;
using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

/// <summary>Guarda, como provisórias, as compras que a pessoa conferiu nos prints da fatura aberta do Inter.</summary>
public sealed class RegistrarFaturaAberta(IRepositorioDeTransacoes transacoes, TimeProvider tempo)
{
    public const int Limite = 500;
    private const int TamanhoDaDescricao = 120;
    private const int AnosAtras = 5;
    private const decimal ValorMaximo = 1_000_000m;

    public async Task<ResultadoDaFatura> ExecutarAsync(IReadOnlyList<LinhaDaFatura> lidas, CancellationToken cancelamento = default)
    {
        if (lidas.Count is 0 or > Limite)
        {
            return new ResultadoDaFatura.Invalida($"Envie de 1 a {Limite} compras por vez.");
        }

        var hoje = DateOnly.FromDateTime(tempo.GetLocalNow().DateTime);
        if (lidas.Any(l => !Valida(l, hoje)))
        {
            return new ResultadoDaFatura.Invalida("Há compra sem nome, ou com data ou valor inválido.");
        }

        var guardadas = await transacoes.ListarAsync(cancelamento);
        var linhas = lidas.Select(l => l with { Descricao = l.Descricao.Trim() }).ToList();
        var compras = FaturaAberta.Comparar(guardadas, linhas, () => Guid.NewGuid().ToString("N"));
        var novas = compras.Novas
            .Select(t => t with { Categoria = RegistrarLancamentoRapido.CategoriaDaUltimaVez(guardadas, t.Descricao) })
            .ToList();
        if (novas.Count > 0)
        {
            await transacoes.AdicionarAsync(novas, cancelamento);
        }

        foreach (var (chave, compra) in compras.DoAtalho)
        {
            await transacoes.DefinirOrigemAsync(chave, compra.IdExterno!, compra.Data, cancelamento);
        }

        return new ResultadoDaFatura.Importada(novas.Count, linhas.Count(l => !l.EhPagamento) - novas.Count);
    }

    // Um dia de folga na frente: a api roda em UTC e a pessoa pode estar em outro fuso.
    private static bool Valida(LinhaDaFatura linha, DateOnly hoje) =>
        !string.IsNullOrWhiteSpace(linha.Descricao) && linha.Descricao.Trim().Length <= TamanhoDaDescricao
        && linha.Valor != 0 && Math.Abs(linha.Valor) <= ValorMaximo && decimal.Round(linha.Valor, 2) == linha.Valor
        && linha.Data <= hoje.AddDays(1) && linha.Data >= hoje.AddYears(-AnosAtras);
}
