using System.Net;
using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Domain;
using HdsFinance.Infrastructure.Bancos;
using Microsoft.Extensions.Options;

namespace HdsFinance.Infrastructure.Tests.Bancos;

public class ConexaoPluggyTestes
{
    private const string Item = "11111111-2222-3333-4444-555555555555";

    private sealed class PluggyFalso : HttpMessageHandler
    {
        public Dictionary<string, (HttpStatusCode Status, string Corpo)> Respostas { get; } = new()
        {
            ["POST /auth"] = (HttpStatusCode.OK, """{"apiKey":"chave"}"""),
            [$"GET /items/{Item}"] = (HttpStatusCode.OK, """{"status":"UPDATED","lastUpdatedAt":"2026-12-29T09:00:00.000Z","consentExpiresAt":"2027-10-01T00:00:00.000Z"}"""),
            [$"GET /accounts?itemId={Item}&page=1"] = (HttpStatusCode.OK, """
                {"totalPages":1,"results":[{"id":"conta","type":"BANK","subtype":"CHECKING_ACCOUNT","balance":120.5},{"id":"cartao","type":"CREDIT","subtype":"CREDIT_CARD","balance":50}]}
                """),
            ["GET /v2/transactions?accountId=conta&dateFrom=2026-10-01"] = (HttpStatusCode.OK, """
                {"next":"https://outro.exemplo/roubo?accountId=conta&after=2","results":[
                {"id":"1","date":"2026-12-20T00:00:00.000Z","amount":-30,"description":"Pix enviado 123.456.789-09 Fulano","status":"POSTED","updatedAt":"2026-12-21T00:00:00.000Z"}]}
                """),
            ["GET /v2/transactions?accountId=conta&after=2"] = (HttpStatusCode.OK, """
                {"next":null,"results":[{"id":"2","providerId":"do-banco","date":"2026-12-21T01:30:00.000Z","amount":10,"description":"Resgate","status":"PENDING","operationType":"RESGATE_APLIC_FINANCEIRA"}]}
                """),
            ["GET /v2/transactions?accountId=cartao&dateFrom=2026-10-01"] = (HttpStatusCode.OK, """
                {"results":[
                {"id":"3","date":"2026-12-05T00:00:00.000Z","amount":25.5,"description":"Curso","creditCardMetadata":{"installmentNumber":2,"totalInstallments":3,"billId":"f"}},
                {"id":"4","date":"2026-12-06T00:00:00.000Z","amount":-80,"description":"Inter","operationType":"PAGAMENTO_FATURA"}]}
                """),
            ["GET /bills?accountId=cartao&page=1"] = (HttpStatusCode.OK, """{"totalPages":1,"results":[{"id":"f","dueDate":"2026-12-10T00:00:00.000Z","totalAmount":25.5}]}"""),
            [$"GET /investments?itemId={Item}&page=1"] = (HttpStatusCode.OK, """
                {"totalPages":1,"results":[
                {"name":"Empresa","code":"ABCD3","type":"EQUITY","quantity":10,"balance":300,"status":"ACTIVE"},
                {"name":"CDB","type":"FIXED_INCOME","quantity":1,"amount":105,"balance":103,"issueDate":"2026-01-10T00:00:00.000Z","dueDate":"2028-01-10T00:00:00.000Z","status":"ACTIVE"},
                {"name":"Velho","type":"FIXED_INCOME","balance":0,"status":"TOTAL_WITHDRAWAL"}]}
                """),
        };

        public List<string> Pedidos { get; } = [];

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage requisicao, CancellationToken cancelamento)
        {
            var pedido = $"{requisicao.Method} {requisicao.RequestUri!.PathAndQuery}";
            Pedidos.Add(pedido);
            requisicao.RequestUri.Host.Should().Be("api.pluggy.ai");
            requisicao.Headers.Contains("X-API-KEY").Should().Be(requisicao.Method == HttpMethod.Get);
            var (status, corpo) = Respostas[pedido];
            return Task.FromResult(new HttpResponseMessage(status) { Content = new StringContent(corpo, System.Text.Encoding.UTF8, "application/json") });
        }
    }

    private readonly PluggyFalso _servidor = new();

    private ConexaoPluggy Montar(string? segredo = "segredo-ficticio") => new(
        new HttpClient(_servidor) { BaseAddress = new Uri(OpcoesDoPluggy.EnderecoPadrao) },
        Options.Create(new OpcoesDoPluggy { ClientId = "cliente", ClientSecret = segredo, ItemId = Item, EsperaParaRepetir = TimeSpan.Zero }),
        new RelogioDeBrasilia());

    private async Task<FalhaDoBanco> MotivoAsync() =>
        (await Montar().LerAsync(new DateOnly(2026, 10, 1))).Should().BeOfType<LeituraDoBanco.Falhou>().Subject.Motivo;

    [Fact]
    public async Task Le_conta_cartao_e_investimentos_no_nosso_sinal_sem_documento_e_sem_sair_do_endereco()
    {
        var lida = (await Montar().LerAsync(new DateOnly(2026, 10, 1))).Should().BeOfType<LeituraDoBanco.Lida>().Subject;

        lida.Conta!.Saldo.Should().Be(120.5m);
        lida.Conta.Lancamentos.Select(l => (l.Id, l.Data, l.Valor, l.Efetivado, l.DeInvestimento)).Should().Equal(
            ("1", new DateOnly(2026, 12, 20), -30m, true, false),
            // 1h30 em UTC ainda é o dia anterior em Brasília.
            ("do-banco", new DateOnly(2026, 12, 20), 10m, false, true));
        lida.Conta.Lancamentos[0].Descricao.Should().Contain("Fulano").And.NotContain("123");

        var (curso, pagamento) = (lida.Cartao!.Lancamentos[0], lida.Cartao.Lancamentos[1]);
        (curso.Data, curso.Valor, curso.Descricao, curso.Fatura).Should().Be((new DateOnly(2026, 11, 5), -25.5m, "Curso (Parcela 02 de 03)", "f"));
        new LinhaDaFatura(curso.Data, curso.Descricao, curso.Valor).DataDaCobranca.Should().Be(new DateOnly(2026, 12, 5));
        new LinhaDaFatura(pagamento.Data, pagamento.Descricao, pagamento.Valor).EhPagamento.Should().BeTrue();
        lida.Cartao.Faturas.Should().Equal(new FaturaLida("f", new DateOnly(2026, 12, 10), 25.5m));

        lida.Investimentos.Select(i => (i.Codigo, i.Valor, i.Vencimento)).Should().Equal(
            ("ABCD3", 300m, null), (null, 105m, new DateOnly(2028, 1, 10)));
    }

    [Theory]
    [InlineData("""{"status":"LOGIN_ERROR","lastUpdatedAt":"2026-12-29T09:00:00.000Z"}""", FalhaDoBanco.AutorizacaoVencida)]
    [InlineData("""{"status":"UPDATED","lastUpdatedAt":"2020-12-29T09:00:00.000Z","consentExpiresAt":"2021-01-01T00:00:00.000Z"}""", FalhaDoBanco.AutorizacaoVencida)]
    [InlineData("""{"status":"UPDATING"}""", FalhaDoBanco.ForaDoAr)]
    public async Task Confere_a_conexao_antes_porque_vencida_ela_devolve_listas_vazias(string item, FalhaDoBanco esperada)
    {
        _servidor.Respostas[$"GET /items/{Item}"] = (HttpStatusCode.OK, item);

        (await MotivoAsync()).Should().Be(esperada);
        _servidor.Pedidos.Should().HaveCount(2);
    }

    [Theory]
    [InlineData(HttpStatusCode.Unauthorized, FalhaDoBanco.ChaveRecusada, 1)]
    [InlineData(HttpStatusCode.Forbidden, FalhaDoBanco.ChaveRecusada, 1)]
    [InlineData(HttpStatusCode.InternalServerError, FalhaDoBanco.ForaDoAr, 2)]
    [InlineData(HttpStatusCode.TooManyRequests, FalhaDoBanco.ForaDoAr, 2)]
    public async Task Separa_a_chave_recusada_do_servico_fora_do_ar_e_repete_uma_vez(HttpStatusCode status, FalhaDoBanco esperada, int pedidos)
    {
        _servidor.Respostas["POST /auth"] = (status, "{}");

        (await MotivoAsync()).Should().Be(esperada);
        _servidor.Pedidos.Should().HaveCount(pedidos);
    }

    [Fact]
    public async Task Sem_as_chaves_nao_consulta_nada()
    {
        Montar(segredo: null).Configurada.Should().BeFalse();
        (await Montar(segredo: null).LerAsync(default)).Should().BeOfType<LeituraDoBanco.Falhou>();
        _servidor.Pedidos.Should().BeEmpty();
    }
}
