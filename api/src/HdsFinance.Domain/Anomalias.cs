namespace HdsFinance.Domain;

public enum TipoDeAnomalia
{
    /// <summary>Gasto muito acima do costume da própria categoria.</summary>
    ForaDoPadrao,

    /// <summary>Mesma descrição e mesmo valor no mesmo dia: pode ser cobrança em dobro.</summary>
    PossivelDuplicada,
}

/// <summary>Referencia é o costume da categoria (a mediana) ou, na duplicada, o valor da primeira cobrança.</summary>
public sealed record Anomalia(TipoDeAnomalia Tipo, string Chave, DateOnly Data, string Descricao, string Categoria, decimal Valor, decimal Referencia);

/// <summary>Gastos do mês mais recente que merecem um olhar: fora do padrão da categoria ou cobrados duas vezes.</summary>
public static class Anomalias
{
    private const int MinimoDeHistorico = 5;
    private const decimal VezesOCostume = 3m;
    private const decimal DiferencaMinima = 100m;
    private const decimal ValorMinimoDaDuplicada = 10m;

    public static IReadOnlyList<Anomalia> Detectar(IEnumerable<TransacaoCategorizada> transacoes)
    {
        var gastos = transacoes.Where(t => t.EhGastoConfirmado).OrderBy(t => t.Data).ToList();
        if (gastos.Count == 0)
        {
            return [];
        }

        var ultima = gastos[^1].Data;
        var doMes = gastos.Where(t => t.Data.Year == ultima.Year && t.Data.Month == ultima.Month).ToList();

        return [.. ForaDoPadrao(gastos, doMes), .. Duplicadas(doMes)];
    }

    /// <summary>A mediana, e não a média, para um gasto fora da curva não esconder o próximo.</summary>
    private static IEnumerable<Anomalia> ForaDoPadrao(List<TransacaoCategorizada> gastos, List<TransacaoCategorizada> doMes)
    {
        foreach (var t in doMes)
        {
            var anteriores = gastos
                .Where(a => a.Categoria == t.Categoria && a.Data < t.Data)
                .Select(a => -a.Valor)
                .ToList();
            if (anteriores.Count < MinimoDeHistorico)
            {
                continue;
            }

            var costume = Estatistica.Mediana(anteriores);
            var valor = -t.Valor;
            if (valor >= costume * VezesOCostume && valor - costume >= DiferencaMinima)
            {
                yield return new Anomalia(TipoDeAnomalia.ForaDoPadrao, t.Chave, t.Data, t.Descricao, t.Categoria, valor, costume);
            }
        }
    }

    private static IEnumerable<Anomalia> Duplicadas(List<TransacaoCategorizada> doMes) => doMes
        .Where(t => -t.Valor >= ValorMinimoDaDuplicada)
        .GroupBy(t => (t.Data, t.Valor, Descricao: TextoNormalizado.De(t.Descricao)))
        .Where(g => g.Count() > 1)
        .SelectMany(g => g.Skip(1).Select(t =>
            new Anomalia(TipoDeAnomalia.PossivelDuplicada, t.Chave, t.Data, t.Descricao, t.Categoria, -t.Valor, -g.First().Valor)));
}
