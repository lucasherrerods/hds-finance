namespace HdsFinance.Domain;

/// <summary>
/// O "e se": cortar um gasto todo mês, fazer uma compra à vista ou parcelar uma compra.
/// Corte é o que deixa de sair por mês; a compra parcelada é dividida em partes iguais.
/// </summary>
public sealed record Cenario(decimal CortePorMes, decimal CompraAVista, decimal CompraParcelada, int Parcelas);

/// <summary>Quanto sobra acumulado até o fim de cada mês, sem e com o cenário.</summary>
public sealed record PontoDaSimulacao(MesDeReferencia Mes, decimal Atual, decimal Simulado);

public sealed record Simulacao(decimal SobraDeCostume, IReadOnlyList<PontoDaSimulacao> Pontos)
{
    private const int MesesDeCostume = 3;
    public const int MesesNaSimulacao = 6;

    /// <summary>
    /// O costume é a mediana do resultado (entradas menos saídas) dos últimos meses já fechados, para um mês fora da curva
    /// não puxar o resto; o mês em andamento fica de fora. Investido não entra, como no resultado do mês. Sem meses fechados, nulo.
    /// </summary>
    public static Simulacao? Projetar(IReadOnlyList<ResumoMensal> meses, Cenario cenario, MesDeReferencia aPartirDe, int quantos = MesesNaSimulacao)
    {
        var fechados = meses
            .Where(m => m.Mes.AntesDe(aPartirDe))
            .OrderByDescending(m => m.Mes.Ano).ThenByDescending(m => m.Mes.Mes)
            .Take(MesesDeCostume)
            .Select(m => m.Resultado)
            .ToList();
        if (fechados.Count == 0)
        {
            return null;
        }

        var costume = Estatistica.Mediana(fechados);
        var parcela = cenario.Parcelas > 0 ? Math.Round(cenario.CompraParcelada / cenario.Parcelas, 2) : 0m;

        var pontos = new List<PontoDaSimulacao>();
        decimal atual = 0m, simulado = 0m;
        for (var i = 0; i < quantos; i++)
        {
            atual += costume;
            simulado += costume + cenario.CortePorMes - (i == 0 ? cenario.CompraAVista : 0m) - (i < cenario.Parcelas ? parcela : 0m);
            pontos.Add(new PontoDaSimulacao(MesDeReferencia.De(new DateOnly(aPartirDe.Ano, aPartirDe.Mes, 1).AddMonths(i)), atual, simulado));
        }

        return new Simulacao(costume, pontos);
    }
}
