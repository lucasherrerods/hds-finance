using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.RegularExpressions;
using HdsFinance.Application.Admin;
using Microsoft.Extensions.Options;

namespace HdsFinance.Infrastructure.Cotacoes;

public sealed class OpcoesDeCotacoes
{
    public const string Secao = "Cotacoes";
    public const string EnderecoPadrao = "https://brapi.dev/";

    /// <summary>Sem ela, nenhuma consulta sai, e o planejador usa os preços do arquivo da B3.</summary>
    public string? ChaveDaApi { get; set; }
}

/// <summary>O último preço de cada código, enquanto a api estiver no ar. É público: não diz quem perguntou.</summary>
public sealed class MemoriaDasCotacoes
{
    private readonly ConcurrentDictionary<string, (decimal? Preco, DateTimeOffset ValidoAte)> _precos = new();
    private long _pausadaAte;

    public (decimal? Preco, bool Valido) Ler(string codigo, DateTimeOffset agora) =>
        _precos.TryGetValue(codigo, out var guardado) ? (guardado.Preco, agora < guardado.ValidoAte) : (null, false);

    public void Guardar(string codigo, decimal? preco, DateTimeOffset validoAte) => _precos[codigo] = (preco, validoAte);

    /// <summary>Cota esgotada ou chave recusada: insistir só gastaria tempo.</summary>
    public void Pausar(DateTimeOffset ate) => Interlocked.Exchange(ref _pausadaAte, ate.UtcTicks);

    public bool Pausada(DateTimeOffset agora) => agora.UtcTicks < Interlocked.Read(ref _pausadaAte);
}

/// <summary>
/// Cotações da brapi.dev. O plano gratuito aceita um código por consulta, 1.000 consultas por mês e dados de 30 em 30 minutos,
/// então o preço fica guardado por esse tempo. Falha usa o último preço bom, ou deixa o código de fora.
/// </summary>
public sealed partial class CotacoesDaBrapi(HttpClient cliente, IOptions<OpcoesDeCotacoes> opcoes, MemoriaDasCotacoes memoria, TimeProvider tempo) : IFonteDeCotacoes
{
    private const int MaximoDeCodigos = 40;
    private const int AoMesmoTempo = 4;
    private static readonly TimeSpan Validade = TimeSpan.FromMinutes(30);
    private static readonly TimeSpan EsperaDepoisDeFalha = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan ValidadeDoDesconhecido = TimeSpan.FromHours(24);

    // O código vem do arquivo da pessoa: só entra no endereço o que tem cara de código da B3.
    [GeneratedRegex("^[A-Z][A-Z0-9]{3}[0-9]{1,2}$")]
    private static partial Regex CodigoDaB3();

    public async Task<IReadOnlyDictionary<string, decimal>> ConsultarAsync(IReadOnlyCollection<string> codigos, CancellationToken cancelamento = default)
    {
        var precos = new ConcurrentDictionary<string, decimal>();
        if (string.IsNullOrWhiteSpace(opcoes.Value.ChaveDaApi))
        {
            return precos;
        }

        await Parallel.ForEachAsync(
            codigos.Where(c => CodigoDaB3().IsMatch(c)).Distinct().Take(MaximoDeCodigos),
            new ParallelOptions { MaxDegreeOfParallelism = AoMesmoTempo, CancellationToken = cancelamento },
            async (codigo, cancelar) =>
            {
                if (await PrecoAsync(codigo, cancelar) is { } preco)
                {
                    precos[codigo] = preco;
                }
            });
        return precos;
    }

    private async Task<decimal?> PrecoAsync(string codigo, CancellationToken cancelamento)
    {
        var agora = tempo.GetUtcNow();
        var (guardado, valido) = memoria.Ler(codigo, agora);
        if (valido || memoria.Pausada(agora))
        {
            return guardado;
        }

        try
        {
            using var pedido = new HttpRequestMessage(HttpMethod.Get, $"api/quote/{codigo}");
            pedido.Headers.Authorization = new AuthenticationHeaderValue("Bearer", opcoes.Value.ChaveDaApi!.Trim());
            using var resposta = await cliente.SendAsync(pedido, cancelamento);
            if (resposta.StatusCode is HttpStatusCode.NotFound)
            {
                memoria.Guardar(codigo, null, agora + ValidadeDoDesconhecido);
                return null;
            }

            if (resposta.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.PaymentRequired or HttpStatusCode.Forbidden or HttpStatusCode.TooManyRequests)
            {
                memoria.Pausar(agora + EsperaDepoisDeFalha);
                return guardado;
            }

            resposta.EnsureSuccessStatusCode();
            using var json = JsonDocument.Parse(await resposta.Content.ReadAsStringAsync(cancelamento));
            if (Ler(json.RootElement, codigo) is { } preco)
            {
                memoria.Guardar(codigo, preco, agora + Validade);
                return preco;
            }
        }
        catch (Exception erro) when (erro is HttpRequestException or JsonException || (erro is TaskCanceledException && !cancelamento.IsCancellationRequested))
        {
            // Cai no preço guardado, logo abaixo.
        }

        memoria.Guardar(codigo, guardado, agora + EsperaDepoisDeFalha);
        return guardado;
    }

    private static decimal? Ler(JsonElement raiz, string codigo) =>
        raiz.ValueKind == JsonValueKind.Object && raiz.TryGetProperty("results", out var lista) && lista.ValueKind == JsonValueKind.Array
            && lista.EnumerateArray().FirstOrDefault() is { ValueKind: JsonValueKind.Object } ativo
            && ativo.TryGetProperty("symbol", out var simbolo) && simbolo.ValueKind == JsonValueKind.String && simbolo.GetString() == codigo
            && ativo.TryGetProperty("regularMarketPrice", out var campo) && campo.ValueKind == JsonValueKind.Number && campo.TryGetDecimal(out var preco) && preco > 0
            ? Math.Round(preco, 2) : null;
}
