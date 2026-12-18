namespace HdsFinance.Domain;

internal static class Estatistica
{
    /// <summary>Para o costume: um valor fora da curva não puxa o resto, como puxaria a média. Pede ao menos um valor.</summary>
    public static decimal Mediana(IEnumerable<decimal> valores)
    {
        var ordenados = valores.Order().ToList();
        var meio = ordenados.Count / 2;
        return ordenados.Count % 2 == 1 ? ordenados[meio] : (ordenados[meio - 1] + ordenados[meio]) / 2;
    }
}
