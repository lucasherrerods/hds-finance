using System.Globalization;

namespace HdsFinance.Infrastructure.Extratos;

/// <summary>Valor escrito no jeito brasileiro: "1.234,56" ou "-1234,56".</summary>
internal static class ValorEmReais
{
    private static readonly CultureInfo PtBr = CultureInfo.GetCultureInfo("pt-BR");

    public static bool TentarLer(string texto, out decimal valor) =>
        decimal.TryParse(texto.Trim(), NumberStyles.Number | NumberStyles.AllowLeadingSign, PtBr, out valor);
}
