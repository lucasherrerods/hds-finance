using System.Diagnostics;
using System.Diagnostics.Metrics;

namespace HdsFinance.Api.Transparencia;

/// <summary>
/// Só contagens e tempos, nunca o que veio no arquivo: nada aqui sabe valor, descrição ou quem mandou.
/// Os mesmos números saem num Meter, para qualquer coletor de OpenTelemetry ler, e na rota pública /transparencia.
/// </summary>
public sealed class Medicoes : IDisposable
{
    public const string NomeDoMedidor = "HdsFinance";

    private readonly Meter _medidor = new(NomeDoMedidor);
    private readonly Counter<long> _lidos;
    private readonly Counter<long> _recusados;
    private readonly Histogram<double> _duracao;
    private readonly DateTimeOffset _desde;
    private long _totalLidos;
    private long _totalRecusados;
    private long _somaDosMilissegundos;

    public Medicoes(TimeProvider relogio)
    {
        _desde = relogio.GetUtcNow();
        _lidos = _medidor.CreateCounter<long>("hds.demonstracao.extratos_lidos");
        _recusados = _medidor.CreateCounter<long>("hds.demonstracao.extratos_recusados");
        _duracao = _medidor.CreateHistogram<double>("hds.demonstracao.leitura", unit: "ms");
    }

    /// <summary>Recusado é o arquivo que o leitor não entendeu; o motivo não entra.</summary>
    public void RegistrarLeitura(bool lido, TimeSpan duracao)
    {
        if (lido)
        {
            _lidos.Add(1);
            Interlocked.Increment(ref _totalLidos);
            Interlocked.Add(ref _somaDosMilissegundos, (long)duracao.TotalMilliseconds);
        }
        else
        {
            _recusados.Add(1);
            Interlocked.Increment(ref _totalRecusados);
        }

        _duracao.Record(duracao.TotalMilliseconds);
    }

    public NumerosPublicos Numeros()
    {
        var lidos = Interlocked.Read(ref _totalLidos);
        return new NumerosPublicos(
            _desde,
            lidos,
            Interlocked.Read(ref _totalRecusados),
            lidos == 0 ? null : Interlocked.Read(ref _somaDosMilissegundos) / lidos);
    }

    public static Stopwatch Cronometrar() => Stopwatch.StartNew();

    public void Dispose() => _medidor.Dispose();
}

/// <summary>Desde quando a api está de pé, porque os números vivem só na memória e zeram a cada nova versão.</summary>
public sealed record NumerosPublicos(DateTimeOffset Desde, long ExtratosLidosNaDemo, long ExtratosRecusadosNaDemo, long? TempoMedioDaLeituraEmMs);
