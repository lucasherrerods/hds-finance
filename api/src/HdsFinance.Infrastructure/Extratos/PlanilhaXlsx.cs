using System.IO.Compression;
using System.Xml;
using System.Xml.Linq;

namespace HdsFinance.Infrastructure.Extratos;

internal sealed record Celula(string Texto, bool Numero);

internal sealed record Aba(string Nome, IReadOnlyList<IReadOnlyDictionary<int, Celula>> Linhas);

/// <summary>Lê só os valores de um .xlsx, que é um zip de XML. O tamanho descompactado tem limite, contra zip bomba.</summary>
internal static class PlanilhaXlsx
{
    private const int TamanhoMaximo = 20 * 1024 * 1024;
    private static readonly XNamespace Planilha = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private static readonly XNamespace Relacoes = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

    /// <summary>Lança <see cref="InvalidDataException"/> ou <see cref="XmlException"/> quando o arquivo não é uma planilha válida.</summary>
    public static IReadOnlyList<Aba> Ler(byte[] conteudo)
    {
        using var zip = new ZipArchive(new MemoryStream(conteudo), ZipArchiveMode.Read);
        var restante = TamanhoMaximo;
        var livro = Abrir("xl/workbook.xml") ?? throw new InvalidDataException();
        var destinos = (Abrir("xl/_rels/workbook.xml.rels") ?? throw new InvalidDataException()).Root!.Elements()
            .ToDictionary(r => (string?)r.Attribute("Id") ?? string.Empty, r => (string?)r.Attribute("Target") ?? string.Empty);
        var textos = Abrir("xl/sharedStrings.xml")?.Root!.Elements(Planilha + "si").Select(Texto).ToList() ?? [];

        var abas = new List<Aba>();
        foreach (var folha in livro.Descendants(Planilha + "sheet"))
        {
            var destino = destinos.GetValueOrDefault((string?)folha.Attribute(Relacoes + "id") ?? string.Empty, string.Empty);
            var caminho = destino.StartsWith('/') ? destino[1..] : $"xl/{destino}";
            if (Abrir(caminho) is { } xml)
            {
                abas.Add(new Aba(
                    (string?)folha.Attribute("name") ?? string.Empty,
                    xml.Descendants(Planilha + "row").Select(l => Linha(l, textos)).ToList()));
            }
        }

        return abas;

        XDocument? Abrir(string caminho)
        {
            if (zip.GetEntry(caminho) is not { } entrada)
            {
                return null;
            }

            using var origem = entrada.Open();
            using var memoria = new MemoryStream();
            var bloco = new byte[81920];
            int lidos;
            while ((lidos = origem.Read(bloco)) > 0)
            {
                restante -= lidos;
                if (restante < 0)
                {
                    throw new InvalidDataException();
                }

                memoria.Write(bloco, 0, lidos);
            }

            memoria.Position = 0;
            using var leitor = XmlReader.Create(memoria, new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null });
            return XDocument.Load(leitor);
        }
    }

    private static Dictionary<int, Celula> Linha(XElement linha, List<string> textos)
    {
        var celulas = new Dictionary<int, Celula>();
        var proxima = 0;
        foreach (var c in linha.Elements(Planilha + "c"))
        {
            var coluna = (string?)c.Attribute("r") is { } referencia ? Coluna(referencia) : proxima;
            proxima = coluna + 1;
            var tipo = (string?)c.Attribute("t") ?? "n";
            var valor = (string?)c.Element(Planilha + "v");
            var texto = tipo switch
            {
                "inlineStr" => c.Element(Planilha + "is") is { } dentro ? Texto(dentro) : null,
                "s" => int.TryParse(valor, out var i) && i >= 0 && i < textos.Count ? textos[i] : null,
                _ => valor,
            };
            if (!string.IsNullOrWhiteSpace(texto))
            {
                celulas[coluna] = new Celula(texto.Trim(), tipo == "n");
            }
        }

        return celulas;
    }

    private static string Texto(XElement elemento) => string.Concat(elemento.Descendants(Planilha + "t").Select(t => t.Value));

    private static int Coluna(string referencia) =>
        referencia.TakeWhile(char.IsAsciiLetterUpper).Aggregate(0, (total, letra) => (total * 26) + letra - 'A' + 1) - 1;
}
