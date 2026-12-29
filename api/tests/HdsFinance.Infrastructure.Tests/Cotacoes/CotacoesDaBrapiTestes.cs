using System.Collections.Concurrent;
using System.Net;
using FluentAssertions;
using HdsFinance.Infrastructure.Cotacoes;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;

namespace HdsFinance.Infrastructure.Tests.Cotacoes;

public class CotacoesDaBrapiTestes
{
    private readonly BrapiFalsa _servidor = new();
    private readonly FakeTimeProvider _tempo = new(new DateTimeOffset(2026, 12, 29, 15, 0, 0, TimeSpan.Zero));
    private readonly MemoriaDasCotacoes _memoria = new();

    private sealed class BrapiFalsa : HttpMessageHandler
    {
        public HttpStatusCode? Falha { get; set; }

        public decimal Preco { get; set; } = 40.5m;

        public ConcurrentQueue<string> Pedidos { get; } = [];

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage requisicao, CancellationToken cancelamento)
        {
            Pedidos.Enqueue($"{requisicao.RequestUri!.PathAndQuery} {requisicao.Headers.Authorization}");
            var codigo = requisicao.RequestUri.Segments[^1];
            var status = Falha ?? (codigo == "EFGH12" ? HttpStatusCode.NotFound : HttpStatusCode.OK);
            var corpo = FormattableString.Invariant($$"""{"results":[{"symbol":"{{codigo}}","regularMarketPrice":{{Preco}}}]}""");
            return Task.FromResult(new HttpResponseMessage(status) { Content = new StringContent(corpo) });
        }
    }

    private CotacoesDaBrapi Montar(string? chave = "chave-de-teste") => new(
        new HttpClient(_servidor) { BaseAddress = new Uri(OpcoesDeCotacoes.EnderecoPadrao) },
        Options.Create(new OpcoesDeCotacoes { ChaveDaApi = chave }), _memoria, _tempo);

    [Fact]
    public async Task Pede_um_codigo_por_vez_com_a_chave_fora_do_endereco_e_ignora_o_que_nao_e_codigo()
    {
        var precos = await Montar().ConsultarAsync(["ABCD3", "EFGH12", "../segredo", "ABCD3"]);

        precos.Should().Equal(new Dictionary<string, decimal> { ["ABCD3"] = 40.5m });
        _servidor.Pedidos.Should().BeEquivalentTo("/api/quote/ABCD3 Bearer chave-de-teste", "/api/quote/EFGH12 Bearer chave-de-teste");
    }

    [Fact]
    public async Task Guarda_por_meia_hora_e_na_falha_usa_o_ultimo_preco()
    {
        await Montar().ConsultarAsync(["ABCD3"]);
        _servidor.Preco = 50m;
        (await Montar().ConsultarAsync(["ABCD3"]))["ABCD3"].Should().Be(40.5m);
        _servidor.Pedidos.Should().HaveCount(1);

        _tempo.Advance(TimeSpan.FromMinutes(31));
        _servidor.Falha = HttpStatusCode.InternalServerError;
        (await Montar().ConsultarAsync(["ABCD3"]))["ABCD3"].Should().Be(40.5m);

        _tempo.Advance(TimeSpan.FromMinutes(11));
        _servidor.Falha = null;
        (await Montar().ConsultarAsync(["ABCD3"]))["ABCD3"].Should().Be(50m);
    }

    [Fact]
    public async Task Cota_esgotada_para_de_consultar_por_um_tempo()
    {
        _servidor.Falha = HttpStatusCode.TooManyRequests;
        (await Montar().ConsultarAsync(["ABCD3"])).Should().BeEmpty();
        (await Montar().ConsultarAsync(["IJKL11"])).Should().BeEmpty();

        _servidor.Pedidos.Should().HaveCount(1);
    }

    [Fact]
    public async Task Sem_chave_nenhuma_consulta_sai()
    {
        (await Montar(null).ConsultarAsync(["ABCD3"])).Should().BeEmpty();
        _servidor.Pedidos.Should().BeEmpty();
    }
}
