using System.Globalization;
using System.IO.Compression;
using System.Security;

namespace HdsFinance.Infrastructure.Tests.Extratos;

/// <summary>Um .xlsx inventado com o desenho da posição da B3. Texto vira célula de texto, e decimal, célula de número.</summary>
internal static class PosicaoFicticia
{
    public const decimal Total = 7150.75m;

    private static readonly object?[] Bolsa = ["Produto", "Instituição", "Código de Negociação", "Quantidade", "Preço de Fechamento", "Valor Atualizado"];

    public static byte[] Montar() => Planilha(
        ("Acoes", [
            Bolsa,
            ["ABCD3 - EMPRESA EXEMPLO S.A.", "CORRETORA UM", "ABCD3", 100m, 32m, 3200m],
            ["ABCD3 - EMPRESA EXEMPLO S.A.", "CORRETORA DOIS", "ABCD3", 10m, 32m, 320m],
            [null, null, null, null, "Total", 3520m],
        ]),
        ("Fundo de Investimento", [Bolsa, ["EFGH11 - FUNDO EXEMPLO", "CORRETORA UM", "EFGH11", 20m, 100m, 2000m]]),
        ("Renda Fixa", [
            ["Produto", "Código", "Quantidade", "Valor Atualizado MTM", "Valor Atualizado CURVA"],
            ["CDB - CDB000 - BANCO EXEMPLO", "CDB000", 1m, 1001m, 1000.75m],
            ["LCI - LCI000 - BANCO EXEMPLO", "LCI000", 1m, "-", "-"],
        ]),
        ("Tesouro Direto", [
            ["Produto", "Quantidade", "Valor Aplicado", "Valor bruto", "Valor líquido", "Valor Atualizado"],
            ["Tesouro Selic 2031", 0.04m, 600m, 635m, 625m, "R$ 630,00"],
        ]));

    public static byte[] Negociacoes(params object?[][] linhas) => Planilha(("Negociação", [
        ["Data do Negócio", "Tipo de Movimentação", "Mercado", "Prazo/Vencimento", "Instituição", "Código de Negociação", "Quantidade", "Preço", "Valor"],
        .. linhas]));

    public static object?[] Negocio(string data, string tipo, string codigo, decimal quantidade, decimal preco) =>
        [data, tipo, "Mercado à Vista", "-", "CORRETORA UM", codigo, quantidade, preco, quantidade * preco];

    public static byte[] Planilha(params (string Nome, object?[][] Linhas)[] abas)
    {
        using var memoria = new MemoryStream();
        using (var zip = new ZipArchive(memoria, ZipArchiveMode.Create, leaveOpen: true))
        {
            var textos = new List<string>();
            for (var i = 0; i < abas.Length; i++)
            {
                var linhas = abas[i].Linhas.Select((l, n) => $"<row r=\"{n + 1}\">{string.Concat(l.Select((v, c) => Celula(v, c, n + 1, textos)))}</row>");
                Gravar($"xl/worksheets/sheet{i + 1}.xml", $"<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><sheetData>{string.Concat(linhas)}</sheetData></worksheet>");
            }

            Gravar("xl/workbook.xml", "<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets>"
                + string.Concat(abas.Select((a, i) => $"<sheet name=\"{SecurityElement.Escape(a.Nome)}\" sheetId=\"{i + 1}\" r:id=\"rId{i + 1}\"/>")) + "</sheets></workbook>");
            Gravar("xl/_rels/workbook.xml.rels", "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
                + string.Concat(abas.Select((_, i) => $"<Relationship Id=\"rId{i + 1}\" Target=\"worksheets/sheet{i + 1}.xml\"/>")) + "</Relationships>");
            Gravar("xl/sharedStrings.xml", "<sst xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">"
                + string.Concat(textos.Select(t => $"<si><t>{SecurityElement.Escape(t)}</t></si>")) + "</sst>");

            void Gravar(string caminho, string xml)
            {
                using var escritor = new StreamWriter(zip.CreateEntry(caminho).Open());
                escritor.Write(xml);
            }
        }

        return memoria.ToArray();
    }

    private static string Celula(object? valor, int coluna, int linha, List<string> textos)
    {
        var referencia = $"{(char)('A' + coluna)}{linha}";
        if (valor is decimal numero)
        {
            return $"<c r=\"{referencia}\"><v>{numero.ToString(CultureInfo.InvariantCulture)}</v></c>";
        }

        if (valor is not string texto)
        {
            return string.Empty;
        }

        textos.Add(texto);
        return $"<c r=\"{referencia}\" t=\"s\"><v>{textos.Count - 1}</v></c>";
    }
}
