namespace HdsFinance.Domain;

public enum SituacaoDoOrcamento
{
    Tranquilo,

    /// <summary>A partir de 80% do limite.</summary>
    Atencao,
    Estourou,
}

public sealed record OrcamentoDoGrupo(string Grupo, decimal Limite, decimal Gasto, decimal Percentual, SituacaoDoOrcamento Situacao);

/// <summary>Limite de gasto por mês para cada grupo de categorias, comparado com o que já saiu no mês.</summary>
public static class Orcamento
{
    /// <summary>O limite do cartão mora junto dos limites por grupo, com este nome.</summary>
    public const string Cartao = "Cartão";

    private const decimal Atencao = 80m;

    /// <summary>Na ordem dos grupos; grupo sem limite fica de fora.</summary>
    public static IReadOnlyList<OrcamentoDoGrupo> Acompanhar(
        IReadOnlyDictionary<string, decimal> limites, IEnumerable<Transacao> transacoes, Categorizador categorizador, MesDeReferencia mes)
    {
        var gastoPorGrupo = transacoes
            .Where(t => t.EhGasto && mes.Contem(t.Data))
            .GroupBy(t => GruposDeCategoria.GrupoDe(categorizador.Categorizar(t)))
            .ToDictionary(g => g.Key, g => -g.Sum(t => t.Valor));

        return GruposDeCategoria.Todos
            .Where(g => limites.TryGetValue(g.Nome, out var limite) && limite > 0)
            .Select(g => Comparar(g.Nome, limites[g.Nome], gastoPorGrupo.GetValueOrDefault(g.Nome)))
            .ToList();
    }

    /// <summary>A soma dos grupos com limite. Nulo quando nenhum tem.</summary>
    public static OrcamentoDoGrupo? Somar(IReadOnlyList<OrcamentoDoGrupo> grupos) =>
        grupos.Count == 0 ? null : Comparar("Total", grupos.Sum(g => g.Limite), grupos.Sum(g => g.Gasto));

    /// <summary>O que foi gasto no cartão no mês contra o limite dele. Fica fora da soma dos grupos, que já contam essas compras.</summary>
    public static OrcamentoDoGrupo? DoCartao(IReadOnlyDictionary<string, decimal> limites, SaidasPorMeio saidas) =>
        limites.TryGetValue(Cartao, out var limite) && limite > 0 ? Comparar(Cartao, limite, saidas.NoCartao) : null;

    private static OrcamentoDoGrupo Comparar(string nome, decimal limite, decimal gastoNoMes)
    {
        var gasto = Math.Max(0m, gastoNoMes);
        var percentual = Math.Round(gasto / limite * 100, 1);
        var situacao = percentual >= 100 ? SituacaoDoOrcamento.Estourou : percentual >= Atencao ? SituacaoDoOrcamento.Atencao : SituacaoDoOrcamento.Tranquilo;
        return new OrcamentoDoGrupo(nome, limite, gasto, percentual, situacao);
    }

    /// <summary>Os grupos que pioraram de situação de um momento para o outro: entraram em atenção ou estouraram.</summary>
    public static IReadOnlyList<OrcamentoDoGrupo> QuePioraram(IReadOnlyList<OrcamentoDoGrupo> antes, IReadOnlyList<OrcamentoDoGrupo> depois) =>
        depois.Where(d => antes.FirstOrDefault(a => a.Grupo == d.Grupo) is { } a && d.Situacao > a.Situacao).ToList();
}
