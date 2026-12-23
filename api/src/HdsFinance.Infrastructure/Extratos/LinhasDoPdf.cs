using UglyToad.PdfPig.Content;

namespace HdsFinance.Infrastructure.Extratos;

/// <summary>Junta as palavras da página em linhas, de cima para baixo, cada uma da esquerda para a direita.</summary>
internal static class LinhasDoPdf
{
    private const double FolgaDaLinha = 3;

    public static IEnumerable<List<Word>> Agrupar(Page pagina)
    {
        var atual = new List<Word>();
        foreach (var palavra in pagina.GetWords().OrderByDescending(p => p.BoundingBox.Bottom))
        {
            if (atual.Count > 0 && atual[0].BoundingBox.Bottom - palavra.BoundingBox.Bottom > FolgaDaLinha)
            {
                yield return [.. atual.OrderBy(p => p.BoundingBox.Left)];
                atual.Clear();
            }

            atual.Add(palavra);
        }

        if (atual.Count > 0)
        {
            yield return [.. atual.OrderBy(p => p.BoundingBox.Left)];
        }
    }
}
