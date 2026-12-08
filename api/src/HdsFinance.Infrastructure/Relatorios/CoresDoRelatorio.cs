namespace HdsFinance.Infrastructure.Relatorios;

/// <summary>
/// Único lugar das cores do PDF e dos e-mails. São as mesmas do tema claro do web (web/src/shared/styles/tokens.css),
/// porque o papel e o corpo do e-mail são claros.
/// </summary>
public static class CoresDoRelatorio
{
    public const string Fundo = "#f5f7fa";
    public const string Superficie = "#fbfcfd";
    public const string Borda = "#dbe1ea";
    public const string Texto = "#19191a";
    public const string TextoSuave = "#5d6063";
    public const string Primaria = "#1d4593";
    public const string PrimariaSuave = "#dde6f5";
    public const string Entrada = "#0f7a52";
    public const string Saida = "#c0392f";

    public static readonly string[] Grafico = ["#1d4593", "#e0a42b", "#14706a", "#7a4fc0", "#a84a2c"];
}
