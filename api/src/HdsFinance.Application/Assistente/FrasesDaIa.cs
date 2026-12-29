using System.Globalization;
using System.Text.RegularExpressions;

namespace HdsFinance.Application.Assistente;

/// <summary>A IA não faz conta: a frase que cita um número que ninguém passou para ela é descartada.</summary>
internal static partial class FrasesDaIa
{
    [GeneratedRegex(@"R\$\s*(\d[\d.]*(?:,\d{1,2})?)")]
    private static partial Regex ValorEmReais();

    [GeneratedRegex(@"(\d[\d.]*(?:,\d+)?)\s*(?:%|por cento)")]
    private static partial Regex Percentual();

    [GeneratedRegex(@"\d[\d.]*(?:,\d{1,2})?")]
    private static partial Regex Numero();

    [GeneratedRegex(@"(?<=[.!?])\s+")]
    private static partial Regex FimDeFrase();

    public static IReadOnlyList<decimal> Reais(string texto) => ValorEmReais().Matches(texto).Select(m => Valor(m.Groups[1].Value)).ToList();

    public static IReadOnlyList<decimal> Percentuais(string texto) => Percentual().Matches(texto).Select(m => Valor(m.Groups[1].Value)).ToList();

    public static IReadOnlyList<decimal> Numeros(string texto) => Numero().Matches(texto).Select(m => Valor(m.Value)).ToList();

    public static string Manter(string texto, Func<string, bool> confere) => string.Join(' ', FimDeFrase().Split(texto).Where(confere)).Trim();

    private static decimal Valor(string texto) =>
        decimal.TryParse(texto.Replace(".", string.Empty).Replace(',', '.'), NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var valor) ? valor : -1m;
}
