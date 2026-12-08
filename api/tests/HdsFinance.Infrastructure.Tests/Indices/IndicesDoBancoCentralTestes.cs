using System.Net;
using FluentAssertions;
using HdsFinance.Domain;
using HdsFinance.Infrastructure.Indices;
using Microsoft.Extensions.Time.Testing;

namespace HdsFinance.Infrastructure.Tests.Indices;

internal sealed class BancoCentralFalso : HttpMessageHandler
{
    public bool Fora { get; set; }

    public List<string> Pedidos { get; } = [];

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage requisicao, CancellationToken cancelamento)
    {
        var caminho = requisicao.RequestUri!.PathAndQuery;
        Pedidos.Add(caminho);
        if (Fora)
        {
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.ServiceUnavailable));
        }

        var corpo = caminho switch
        {
            _ when caminho.Contains("sgs.4391/") => """[{"data":"01/10/2026","valor":"0.90"},{"data":"01/11/2026","valor":"1.05"}]""",
            _ when caminho.Contains("sgs.433/") => """[{"data":"01/10/2026","valor":"0.40"}]""",
            _ when caminho.Contains("sgs.432/") => """[{"data":"05/12/2026","valor":"15.00"}]""",
            _ => "[]",
        };
        return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(corpo) });
    }
}

public class IndicesDoBancoCentralTestes
{
    private readonly BancoCentralFalso _servidor = new();
    private readonly FakeTimeProvider _tempo = new(new DateTimeOffset(2026, 12, 7, 12, 0, 0, TimeSpan.Zero));
    private readonly MemoriaDosIndices _memoria = new();

    private IndicesDoBancoCentral Montar() =>
        new(new HttpClient(_servidor) { BaseAddress = new Uri(IndicesDoBancoCentral.EnderecoPadrao) }, _memoria, _tempo);

    [Fact]
    public async Task Le_cdi_ipca_e_selic_das_series_publicas()
    {
        var indices = await Montar().ConsultarAsync();

        indices!.CdiNoMes.Should().Be(new IndiceMensal(new MesDeReferencia(2026, 11), 1.05m));
        indices.IpcaNoMes.Should().Be(new IndiceMensal(new MesDeReferencia(2026, 10), 0.40m));
        indices.SelicMeta.Should().Be(15m);
        _servidor.Pedidos.Should().Contain("/dados/serie/bcdata.sgs.4391/dados/ultimos/13?formato=json");
    }

    [Fact]
    public async Task Guarda_por_algumas_horas_e_usa_o_ultimo_valor_quando_a_fonte_cai()
    {
        await Montar().ConsultarAsync();
        _servidor.Pedidos.Clear();

        (await Montar().ConsultarAsync()).Should().NotBeNull();
        _servidor.Pedidos.Should().BeEmpty();

        _tempo.Advance(TimeSpan.FromHours(13));
        _servidor.Fora = true;
        (await Montar().ConsultarAsync())!.CdiNoMes!.Percentual.Should().Be(1.05m);
    }

    [Fact]
    public async Task Sem_nada_guardado_e_com_a_fonte_fora_devolve_nulo_e_espera_antes_de_tentar_de_novo()
    {
        _servidor.Fora = true;

        (await Montar().ConsultarAsync()).Should().BeNull();
        var tentativas = _servidor.Pedidos.Count;
        (await Montar().ConsultarAsync()).Should().BeNull();
        _servidor.Pedidos.Should().HaveCount(tentativas);
    }
}
