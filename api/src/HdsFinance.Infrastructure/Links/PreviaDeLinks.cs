using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using HdsFinance.Application.Admin;

namespace HdsFinance.Infrastructure.Links;

/// <summary>Lê as marcas Open Graph da página, as mesmas que os mensageiros usam. Nada é guardado no servidor.</summary>
public sealed partial class PreviaDeLinks(HttpClient cliente) : IPreviaDeLinks
{
    public const int MaximoDaPagina = 1024 * 1024;
    public const int MaximoDaImagem = 3 * 1024 * 1024;
    private const int MaximoDoTitulo = 120;

    // SVG fica de fora: pode trazer código.
    private static readonly string[] TiposDeImagem = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];

    public async Task<PreviaDoLink?> BuscarAsync(Uri endereco, CancellationToken cancelamento = default)
    {
        try
        {
            using var pagina = await cliente.GetAsync(endereco, HttpCompletionOption.ResponseHeadersRead, cancelamento);
            if (!pagina.IsSuccessStatusCode || pagina.Content.Headers.ContentType?.MediaType != "text/html")
            {
                return null;
            }

            // As marcas ficam no começo, então a página grande é lida só até o limite.
            var (bytes, _) = await LerAsync(pagina, MaximoDaPagina, cancelamento);
            var marcas = Marcas(Encoding.UTF8.GetString(bytes));
            var titulo = marcas.GetValueOrDefault("og:title")?.Trim();
            var (imagem, tipo) = marcas.TryGetValue("og:image", out var foto) && Uri.TryCreate(pagina.RequestMessage?.RequestUri ?? endereco, foto, out var daFoto)
                ? await ImagemAsync(daFoto, cancelamento)
                : (null, null);
            return string.IsNullOrEmpty(titulo) && imagem is null
                ? null
                : new PreviaDoLink(titulo is { Length: > MaximoDoTitulo } ? titulo[..MaximoDoTitulo] : titulo, imagem, tipo);
        }
        catch (Exception erro) when (erro is HttpRequestException or IOException || (erro is OperationCanceledException && !cancelamento.IsCancellationRequested))
        {
            return null;
        }
    }

    private async Task<(byte[]? Imagem, string? Tipo)> ImagemAsync(Uri endereco, CancellationToken cancelamento)
    {
        if (endereco.Scheme != Uri.UriSchemeHttps && endereco.Scheme != Uri.UriSchemeHttp)
        {
            return (null, null);
        }

        try
        {
            using var resposta = await cliente.GetAsync(endereco, HttpCompletionOption.ResponseHeadersRead, cancelamento);
            var tipo = resposta.Content.Headers.ContentType?.MediaType;
            if (!resposta.IsSuccessStatusCode || !TiposDeImagem.Contains(tipo))
            {
                return (null, null);
            }

            var (bytes, inteira) = await LerAsync(resposta, MaximoDaImagem, cancelamento);
            return inteira ? (bytes, tipo) : (null, null);
        }
        catch (Exception erro) when (erro is HttpRequestException or IOException || (erro is OperationCanceledException && !cancelamento.IsCancellationRequested))
        {
            // Sem a foto, o título ainda serve.
            return (null, null);
        }
    }

    private static async Task<(byte[] Bytes, bool Inteiro)> LerAsync(HttpResponseMessage resposta, int maximo, CancellationToken cancelamento)
    {
        // O tempo limite do HttpClient só vale até os cabeçalhos: um site que pinga o corpo devagar prenderia a requisição.
        using var limite = CancellationTokenSource.CreateLinkedTokenSource(cancelamento);
        limite.CancelAfter(TimeSpan.FromSeconds(8));
        await using var corpo = await resposta.Content.ReadAsStreamAsync(limite.Token);
        using var memoria = new MemoryStream();
        var pedaco = new byte[16 * 1024];
        int lidos;
        while ((lidos = await corpo.ReadAsync(pedaco, limite.Token)) > 0)
        {
            var cabem = Math.Min(lidos, maximo - (int)memoria.Length);
            memoria.Write(pedaco, 0, cabem);
            if (cabem < lidos)
            {
                return (memoria.ToArray(), false);
            }
        }

        return (memoria.ToArray(), true);
    }

    private static Dictionary<string, string> Marcas(string html)
    {
        var marcas = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (Match marca in Meta().Matches(html))
        {
            var atributos = Atributo().Matches(marca.Value)
                .GroupBy(a => a.Groups["nome"].Value.ToLowerInvariant())
                .ToDictionary(g => g.Key, g => WebUtility.HtmlDecode(g.First().Groups["valor"].Value));
            if ((atributos.GetValueOrDefault("property") ?? atributos.GetValueOrDefault("name")) is { } nome && atributos.TryGetValue("content", out var valor) && valor.Length > 0)
            {
                marcas.TryAdd(nome, valor);
            }
        }

        return marcas;
    }

    [GeneratedRegex("<meta\\s[^>]*>", RegexOptions.IgnoreCase | RegexOptions.NonBacktracking)]
    private static partial Regex Meta();

    [GeneratedRegex("(?<nome>[a-z:]+)\\s*=\\s*(?<aspas>[\"'])(?<valor>.*?)\\k<aspas>", RegexOptions.IgnoreCase | RegexOptions.Singleline)]
    private static partial Regex Atributo();
}
