using System.Text.RegularExpressions;

namespace HdsFinance.Infrastructure.Extratos;

/// <summary>CPF e CNPJ de quem pagou ou recebeu não servem para nada aqui e não devem ser guardados.</summary>
internal static partial class DocumentosNaDescricao
{
    public static string Tirar(string descricao) =>
        string.Join(' ', Documento().Replace(descricao, " ").Split(' ', StringSplitOptions.RemoveEmptyEntries));

    [GeneratedRegex(@"(?:\bCnpj\s*)?(?:\b\d{2}\.\d{3}\.\d{3}/\d{4}-\d{2}\b|\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|\b\d{2}\.\d{3}\.\d{3}\b|\b\d{11,15}\b)", RegexOptions.IgnoreCase)]
    private static partial Regex Documento();
}
