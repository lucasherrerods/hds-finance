using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using HdsFinance.Application.Admin;
using HdsFinance.Domain;

namespace HdsFinance.Infrastructure.Indices;

/// <summary>Os índices da última consulta, enquanto a api estiver no ar. São públicos: não há dado de ninguém aqui.</summary>
public sealed class MemoriaDosIndices
{
    private readonly Lock _trava = new();
    private IndicesEconomicos? _indices;
    private DateTimeOffset _validoAte = DateTimeOffset.MinValue;

    public (IndicesEconomicos? Indices, bool Valido) Ler(DateTimeOffset agora)
    {
        lock (_trava)
        {
            return (_indices, agora < _validoAte);
        }
    }

    /// <summary>Uma falha mantém o último valor bom e só adia a próxima tentativa.</summary>
    public void Guardar(IndicesEconomicos? indices, DateTimeOffset validoAte)
    {
        lock (_trava)
        {
            _indices = indices ?? _indices;
            _validoAte = validoAte;
        }
    }
}

/// <summary>
/// CDI, IPCA e Selic do SGS do Banco Central: aberto, gratuito e sem chave. A consulta não leva nada de quem usa,
/// só o número da série. Se a fonte cair, vale o último valor guardado, e a tela segue sem os índices se não houver nenhum.
/// </summary>
public sealed class IndicesDoBancoCentral(HttpClient cliente, MemoriaDosIndices memoria, TimeProvider tempo) : IFonteDeIndices
{
    public const string EnderecoPadrao = "https://api.bcb.gov.br/";

    // Séries do SGS: CDI acumulado no mês, IPCA do mês e meta da Selic definida pelo Copom.
    private const int SerieDoCdi = 4391;
    private const int SerieDoIpca = 433;
    private const int SerieDaSelic = 432;
    private const int MesesPedidos = 13;

    private static readonly TimeSpan Validade = TimeSpan.FromHours(12);
    private static readonly TimeSpan EsperaDepoisDeFalha = TimeSpan.FromMinutes(10);
    private static readonly CultureInfo Invariante = CultureInfo.InvariantCulture;

    private sealed record Ponto([property: JsonPropertyName("data")] string Data, [property: JsonPropertyName("valor")] string Valor);

    public async Task<IndicesEconomicos?> ConsultarAsync(CancellationToken cancelamento = default)
    {
        var agora = tempo.GetUtcNow();
        var (guardados, valido) = memoria.Ler(agora);
        if (valido)
        {
            return guardados;
        }

        try
        {
            var cdi = LerSerieAsync(SerieDoCdi, MesesPedidos, cancelamento);
            var ipca = LerSerieAsync(SerieDoIpca, MesesPedidos, cancelamento);
            var selic = LerSerieAsync(SerieDaSelic, 1, cancelamento);
            await Task.WhenAll(cdi, ipca, selic);

            var indices = IndicesEconomicos.De(Mensal(cdi.Result), Mensal(ipca.Result), selic.Result.LastOrDefault() is { } s ? Numero(s.Valor) : null);
            memoria.Guardar(indices, agora + Validade);
            return indices;
        }
        catch (Exception erro) when (erro is HttpRequestException or TaskCanceledException or System.Text.Json.JsonException or FormatException)
        {
            memoria.Guardar(null, agora + EsperaDepoisDeFalha);
            return guardados;
        }
    }

    private async Task<IReadOnlyList<Ponto>> LerSerieAsync(int serie, int ultimos, CancellationToken cancelamento) =>
        await cliente.GetFromJsonAsync<List<Ponto>>($"dados/serie/bcdata.sgs.{serie}/dados/ultimos/{ultimos}?formato=json", cancelamento) ?? [];

    private static List<IndiceMensal> Mensal(IReadOnlyList<Ponto> pontos) => pontos
        .Select(p => new IndiceMensal(MesDeReferencia.De(DateOnly.ParseExact(p.Data, "dd/MM/yyyy", Invariante)), Numero(p.Valor)))
        .ToList();

    private static decimal Numero(string valor) => decimal.Parse(valor, NumberStyles.Number, Invariante);
}
