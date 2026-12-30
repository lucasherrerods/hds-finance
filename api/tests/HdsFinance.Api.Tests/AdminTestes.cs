using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;
using HdsFinance.Api.Admin;
using HdsFinance.Application.Acesso;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Assistente;
using HdsFinance.Domain;
using HdsFinance.Infrastructure;
using HdsFinance.Infrastructure.Repositorios;
using HdsFinance.Infrastructure.Tests.Extratos;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace HdsFinance.Api.Tests;

/// <summary>A área admin de ponta a ponta, com SQLite em memória no lugar do Postgres.</summary>
public sealed class AdminTestes(WebApplicationFactory<Program> fabrica) : IClassFixture<WebApplicationFactory<Program>>, IDisposable
{
    private const string EmailDoAdmin = "admin@exemplo.com";

    private readonly SqliteConnection _conexao = AbrirConexao();
    private readonly NotificadorFalso _notificador = new();
    private readonly GoogleFalso _google = new();

    public void Dispose() => _conexao.Dispose();

    private static SqliteConnection AbrirConexao()
    {
        var conexao = new SqliteConnection("DataSource=:memory:");
        conexao.Open();
        return conexao;
    }

    private sealed class NotificadorFalso : INotificador
    {
        public List<MesDeReferencia> Enviados { get; } = [];

        public Task<ResultadoDoEnvio> EnviarAsync(MesDeReferencia mes, byte[] pdf, CancellationToken cancelamento = default)
        {
            Enviados.Add(mes);
            return Task.FromResult<ResultadoDoEnvio>(new ResultadoDoEnvio.Enviado());
        }
    }

    /// <summary>O código do retorno é "codigo-" mais o e-mail da conta: cada e-mail é uma conta do Google.</summary>
    private sealed class GoogleFalso : IProvedorDeIdentidade
    {
        public string EnderecoDeEntrada(string estado) => $"https://google.exemplo/entrar?state={estado}";

        public Task<IdentidadeDoGoogle?> ConfirmarAsync(string codigo, CancellationToken cancelamento = default) =>
            Task.FromResult(codigo.StartsWith("codigo-", StringComparison.Ordinal)
                ? new IdentidadeDoGoogle($"google-{codigo[7..]}", codigo[7..], "Pessoa", null)
                : null);
    }

    /// <summary>Entende toda pergunta como pedido de conselho e guarda o que iria para a IA.</summary>
    private sealed class AssistenteFalso : IAssistente
    {
        public List<string> Pedidos { get; } = [];

        public Task<string?> GerarAsync(string instrucoes, string pedido, bool json = false, CancellationToken cancelamento = default)
        {
            Pedidos.Add(pedido);
            return Task.FromResult<string?>(instrucoes == Conselho.Instrucoes ? "{\"texto\":\"Segure a comida.\"}" : "{\"tipo\":\"conselho\"}");
        }
    }

    private readonly AssistenteFalso _assistente = new();

    private sealed class IndicesFixos : IFonteDeIndices
    {
        public Task<IndicesEconomicos?> ConsultarAsync(CancellationToken cancelamento = default) =>
            Task.FromResult<IndicesEconomicos?>(IndicesEconomicos.De([new IndiceMensal(new MesDeReferencia(2026, 11), 1m)], [], 15m));
    }

    private sealed class NotificadorSemanalFalso : INotificadorSemanal
    {
        public List<IReadOnlyList<string>> Enviados { get; } = [];

        public Task<ResultadoDoEnvio> EnviarAsync(ResumoSemanal resumo, IReadOnlyList<string> linhas, CancellationToken cancelamento = default)
        {
            Enviados.Add(linhas);
            return Task.FromResult<ResultadoDoEnvio>(new ResultadoDoEnvio.Enviado());
        }
    }

    private sealed class PushFalso : ICanalDePush
    {
        public List<(string Endereco, Aviso Aviso)> Enviados { get; } = [];

        public string? ChavePublica => "chave-publica";

        public bool Aceita(Aparelho aparelho) => aparelho.Endereco.StartsWith("https://", StringComparison.Ordinal);

        public Task<EntregaDoAviso> EnviarAsync(Aparelho aparelho, Aviso aviso, CancellationToken cancelamento = default)
        {
            Enviados.Add((aparelho.Endereco, aviso));
            return Task.FromResult(EntregaDoAviso.Entregue);
        }
    }

    private readonly PushFalso _push = new();
    private readonly IndicesFixos _indices = new();
    private readonly NotificadorSemanalFalso _notificadorSemanal = new();

    private sealed record ImportacaoJson(int TransacoesNovas, int Duplicadas, string Fechamento);

    private sealed record MensagemJson(string Mensagem);

    private WebApplicationFactory<Program> Fabrica(bool comAdmin, int limite) => fabrica.WithWebHostBuilder(b =>
    {
        b.UseSetting("Admin:LimiteDeLoginPorMinuto", limite.ToString(System.Globalization.CultureInfo.InvariantCulture));
        if (!comAdmin)
        {
            return;
        }

        b.UseSetting("Admin:Email", EmailDoAdmin);
        b.UseSetting("ConnectionStrings:Banco", "Host=nao-usado");
        b.UseSetting("Google:ClientId", "cliente-ficticio");
        b.UseSetting("Google:ClientSecret", "segredo-ficticio");
        b.UseSetting("Google:EnderecoDeRetorno", "http://localhost/admin/google/retorno");
        b.ConfigureTestServices(s =>
        {
            s.RemoveAll<DbContextOptions<BancoDoAdmin>>();
            s.RemoveAll<IDbContextOptionsConfiguration<BancoDoAdmin>>();
            s.AddDbContext<BancoDoAdmin>(o => o.UseSqlite(_conexao));
            s.AddSingleton<INotificador>(_notificador);
            s.AddSingleton<INotificadorSemanal>(_notificadorSemanal);
            s.AddSingleton<IFonteDeIndices>(_indices);
            s.AddSingleton<ICanalDePush>(_push);
            s.AddSingleton<IAssistente>(_assistente);
            s.AddSingleton<IProvedorDeIdentidade>(_google);
        });
    });

    private WebApplicationFactory<Program>? _fabrica;

    /// <summary>Cliente do front: manda o cabeçalho do admin, guarda os cookies e não segue redirecionamentos.</summary>
    private HttpClient Cliente(bool comAdmin = true, int limite = 1000)
    {
        _fabrica ??= Fabrica(comAdmin, limite);
        var cliente = (comAdmin ? _fabrica : Fabrica(false, limite)).CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        cliente.DefaultRequestHeaders.Add(RotasDoAdmin.CabecalhoDoAdmin, "1");
        return cliente;
    }

    /// <summary>Vai ao Google e volta, como o navegador: o estado sai no cookie e volta na URL.</summary>
    private static async Task<HttpResponseMessage> EntrarAsync(HttpClient cliente, string email, string? destino = null)
    {
        var ida = await cliente.GetAsync(destino is null ? "/admin/google/entrar" : $"/admin/google/entrar?destino={destino}");
        ida.StatusCode.Should().Be(HttpStatusCode.Redirect);
        var estado = ida.Headers.Location!.Query.Split("state=")[1];
        return await cliente.GetAsync($"/admin/google/retorno?code=codigo-{Uri.EscapeDataString(email)}&state={estado}");
    }

    private async Task<HttpClient> ClienteLogadoAsync(int limite = 1000, string email = EmailDoAdmin)
    {
        var cliente = Cliente(limite: limite);
        (await EntrarAsync(cliente, email)).StatusCode.Should().Be(HttpStatusCode.Redirect);
        return cliente;
    }

    private static MultipartFormDataContent Amostra() => new()
    {
        { new ByteArrayContent(File.ReadAllBytes(Path.Combine(AppContext.BaseDirectory, "samples", "inter-extrato.ofx"))), "arquivo", "extrato.ofx" },
    };

    [Fact]
    public async Task O_chat_do_assistente_recebe_a_conversa_e_usa_so_os_dados_da_propria_conta()
    {
        var cliente = await ClienteLogadoAsync();
        (await cliente.PostAsync("/admin/extratos", Amostra())).EnsureSuccessStatusCode();
        var pedido = new { pergunta = "e o que me recomenda?", anteriores = new object?[] { new { daPessoa = true, texto = "gastei muito" }, null, new { daPessoa = false } } };

        var resposta = await cliente.PostAsJsonAsync("/admin/assistente/pergunta", pedido);

        (await resposta.Content.ReadFromJsonAsync<RespostaJson>())!.Resposta.Should().Be("Segure a comida.");
        _assistente.Pedidos.Should().HaveCount(2).And.OnlyContain(p => p.Contains("Pessoa: gastei muito"));

        var outra = await ClienteLogadoAsync(email: "ana@exemplo.com");
        var semDados = await outra.PostAsJsonAsync("/admin/assistente/pergunta", pedido);
        (await semDados.Content.ReadFromJsonAsync<RespostaJson>())!.Resposta.Should().Contain("Ainda não há extratos");
        _assistente.Pedidos.Should().HaveCount(2);
    }

    [Fact]
    public async Task Sem_login_as_rotas_do_admin_respondem_401()
    {
        var cliente = Cliente();

        (await cliente.GetAsync("/admin/historico")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await cliente.PostAsync("/admin/extratos", Amostra())).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await cliente.GetAsync("/admin/acesso/sessao")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Entrar_com_o_google_guarda_a_sessao_num_cookie_httponly_e_volta_ao_painel()
    {
        var cliente = Cliente();

        var resposta = await EntrarAsync(cliente, "ana@exemplo.com");

        resposta.Headers.Location!.OriginalString.Should().Be("/painel");
        resposta.Headers.GetValues("Set-Cookie").Should().Contain(c =>
            c.StartsWith(RotasDoAdmin.CookieDaSessao + "=", StringComparison.Ordinal) && c.Contains("httponly", StringComparison.OrdinalIgnoreCase)
            && c.Contains("samesite=strict", StringComparison.OrdinalIgnoreCase)
            && c.Contains("path=/;", StringComparison.OrdinalIgnoreCase));
        using var sessao = JsonDocument.Parse(await cliente.GetStringAsync("/admin/acesso/sessao"));
        sessao.RootElement.GetProperty("email").GetString().Should().Be("ana@exemplo.com");
        sessao.RootElement.GetProperty("nome").GetString().Should().Be("Pessoa");
        sessao.RootElement.GetProperty("desde").GetDateTimeOffset().Should().BeCloseTo(DateTimeOffset.UtcNow, TimeSpan.FromMinutes(1));
    }

    [Fact]
    public async Task O_estado_do_google_vai_num_cookie_lax_e_o_destino_salvar_volta_para_o_painel_pronto()
    {
        var cliente = Cliente();

        var ida = await cliente.GetAsync("/admin/google/entrar?destino=salvar");
        ida.Headers.GetValues("Set-Cookie").Should().Contain(c =>
            c.StartsWith(RotasDoAdmin.CookieDoEstado + "=", StringComparison.Ordinal) && c.Contains("samesite=lax", StringComparison.OrdinalIgnoreCase));
        var estado = ida.Headers.Location!.Query.Split("state=")[1];
        var volta = await cliente.GetAsync($"/admin/google/retorno?code=codigo-ana%40exemplo.com&state={estado}");

        volta.Headers.Location!.OriginalString.Should().Be("/painel?salvar=1");
    }

    [Fact]
    public async Task Volta_sem_o_estado_certo_ou_com_codigo_recusado_nao_abre_sessao()
    {
        var cliente = Cliente();
        await cliente.GetAsync("/admin/google/entrar");

        var forjada = await cliente.GetAsync("/admin/google/retorno?code=codigo-ana%40exemplo.com&state=inventado");
        forjada.Headers.Location!.OriginalString.Should().Be("/entrar?erro=1");
        (await cliente.GetAsync("/admin/historico")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var ida = await cliente.GetAsync("/admin/google/entrar");
        var estado = ida.Headers.Location!.Query.Split("state=")[1];
        (await cliente.GetAsync($"/admin/google/retorno?code=recusado&state={estado}")).Headers.Location!.OriginalString.Should().Be("/entrar?erro=1");
        (await cliente.GetAsync("/admin/historico")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Cada_conta_ve_so_o_proprio_historico()
    {
        var ana = await ClienteLogadoAsync(email: "ana@exemplo.com");
        var beto = await ClienteLogadoAsync(email: "beto@exemplo.com");

        (await ana.PostAsync("/admin/extratos", Amostra())).EnsureSuccessStatusCode();

        using var daAna = JsonDocument.Parse(await ana.GetStringAsync("/admin/historico"));
        using var doBeto = JsonDocument.Parse(await beto.GetStringAsync("/admin/historico"));
        daAna.RootElement.GetProperty("transacoes").GetArrayLength().Should().BeGreaterThan(0);
        doBeto.RootElement.GetProperty("transacoes").GetArrayLength().Should().Be(0);
        (await beto.PostAsync("/admin/extratos", Amostra())).EnsureSuccessStatusCode();
        (await beto.DeleteAsync("/admin/conta")).StatusCode.Should().Be(HttpStatusCode.NoContent);
        using var daAnaDepois = JsonDocument.Parse(await ana.GetStringAsync("/admin/historico"));
        daAnaDepois.RootElement.GetProperty("transacoes").GetArrayLength().Should().Be(daAna.RootElement.GetProperty("transacoes").GetArrayLength());
    }

    [Fact]
    public async Task So_a_conta_do_dono_manda_e_mail()
    {
        var ana = await ClienteLogadoAsync(email: "ana@exemplo.com");
        var dono = await ClienteLogadoAsync();

        using (var sessao = JsonDocument.Parse(await ana.GetStringAsync("/admin/acesso/sessao")))
        {
            sessao.RootElement.GetProperty("dono").GetBoolean().Should().BeFalse();
        }

        var importacao = await (await ana.PostAsync("/admin/extratos", Amostra())).Content.ReadFromJsonAsync<JsonElement>();
        importacao.GetProperty("fechamento").ValueKind.Should().Be(JsonValueKind.Null);
        (await ana.PostAsync("/admin/fechamento?forcar=true", null)).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        var token = await CriarTokenAsync(ana);
        using var semanal = new HttpRequestMessage(HttpMethod.Post, "/admin/atalho/resumo-semanal");
        semanal.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", token);
        (await ana.SendAsync(semanal)).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        _notificador.Enviados.Should().BeEmpty();
        _notificadorSemanal.Enviados.Should().BeEmpty();

        using var doDono = JsonDocument.Parse(await dono.GetStringAsync("/admin/acesso/sessao"));
        doDono.RootElement.GetProperty("dono").GetBoolean().Should().BeTrue();
    }

    [Fact]
    public async Task Objetivo_e_criado_guarda_dinheiro_sai_nos_dados_e_e_so_da_propria_conta()
    {
        var ana = await ClienteLogadoAsync(email: "ana@exemplo.com");
        (await ana.PostAsJsonAsync("/admin/objetivos", new { nome = "Viagem", meta = 1000, guardado = 100, tipo = "Viagem" })).StatusCode.Should().Be(HttpStatusCode.NoContent);
        var criado = (await ana.GetFromJsonAsync<List<ObjetivoJson>>("/admin/objetivos"))!.Single();

        (await ana.PostAsJsonAsync($"/admin/objetivos/{criado.Id}/guardar", new { valor = 900 })).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await ana.PostAsJsonAsync($"/admin/objetivos/{criado.Id}/guardar", new { valor = -5000 })).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await ana.PostAsJsonAsync("/admin/objetivos", new { nome = " ", meta = 1000 })).StatusCode.Should().Be(HttpStatusCode.BadRequest);

        using var dados = JsonDocument.Parse(await ana.GetStringAsync("/admin/conta/dados"));
        dados.RootElement.GetProperty("objetivos")[0].GetProperty("realizado").GetBoolean().Should().BeTrue();

        var beto = await ClienteLogadoAsync(email: "beto@exemplo.com");
        (await beto.GetFromJsonAsync<List<ObjetivoJson>>("/admin/objetivos")).Should().BeEmpty();
        (await beto.DeleteAsync($"/admin/objetivos/{criado.Id}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await ana.DeleteAsync($"/admin/objetivos/{criado.Id}")).StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task Rendimento_vem_das_negociacoes_ou_do_valor_informado()
    {
        MultipartFormDataContent Arquivo(byte[] conteudo) => new() { { new ByteArrayContent(conteudo), "arquivo", "posicao-2026-01-02.xlsx" } };
        var ana = await ClienteLogadoAsync(email: "ana@exemplo.com");
        (await ana.PostAsync("/admin/posicao", Arquivo(PosicaoFicticia.Montar()))).EnsureSuccessStatusCode();
        (await ana.PostAsync("/admin/posicao", Arquivo(PosicaoFicticia.Negociacoes(PosicaoFicticia.Negocio("02/12/2025", "Compra", "ABCD3", 110m, 30m))))).EnsureSuccessStatusCode();
        (await ana.PutAsJsonAsync("/admin/posicao/custos", new { chave = "EFGH11", valor = 110m })).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await ana.PutAsJsonAsync("/admin/posicao/custos", new { chave = "EFGH11", valor = -1m })).StatusCode.Should().Be(HttpStatusCode.BadRequest);

        using var historico = JsonDocument.Parse(await ana.GetStringAsync("/admin/historico"));
        var valor = historico.RootElement.GetProperty("carteira").GetProperty("valor");
        decimal? Ganho(string chave) => valor.GetProperty("ativos").EnumerateArray().Single(a => a.GetProperty("chave").GetString() == chave).GetProperty("rendimento") is { ValueKind: JsonValueKind.Object } r
            ? r.GetProperty("ganho").GetDecimal() : null;
        (Ganho("ABCD3"), Ganho("EFGH11"), Ganho("Tesouro Selic 2031"), Ganho("CDB000")).Should().Be((220m, -200m, 30m, null));
        valor.GetProperty("rendimentoVariavel").GetProperty("ganho").GetDecimal().Should().Be(20m);
        valor.GetProperty("rendimentoFixa").GetProperty("semDados").GetInt32().Should().Be(1);

        using var dados = JsonDocument.Parse(await ana.GetStringAsync("/admin/conta/dados"));
        dados.RootElement.GetProperty("custos").GetProperty("negociacoes").GetArrayLength().Should().Be(1);
        dados.RootElement.GetProperty("custos").GetProperty("informados").GetProperty("EFGH11").GetDecimal().Should().Be(110m);
    }

    [Theory]
    [InlineData("javascript:alert(1)")]
    [InlineData("http://127.0.0.1/admin")]
    public async Task Previa_so_para_quem_entrou_e_nunca_da_rede_do_servidor(string endereco)
    {
        (await Cliente().PostAsJsonAsync("/admin/objetivos/previa", new { endereco })).StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var resposta = await (await ClienteLogadoAsync()).PostAsJsonAsync("/admin/objetivos/previa", new { endereco });

        (await resposta.Content.ReadAsStringAsync()).Should().Be("""{"titulo":null,"imagem":null}""");
    }

    [Fact]
    public async Task Posicao_da_b3_entra_na_carteira_sai_nos_dados_e_e_so_da_propria_conta()
    {
        MultipartFormDataContent Arquivo(byte[] conteudo) => new() { { new ByteArrayContent(conteudo), "arquivo", "posicao-2026-01-02.xlsx" } };
        (await Cliente().PostAsync("/admin/posicao", Arquivo(PosicaoFicticia.Montar()))).StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var ana = await ClienteLogadoAsync(email: "ana@exemplo.com");
        (await ana.PostAsync("/admin/posicao", Arquivo([1, 2, 3]))).StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await ana.PostAsync("/admin/posicao", Arquivo(PosicaoFicticia.Montar()))).StatusCode.Should().Be(HttpStatusCode.OK);

        using var historico = JsonDocument.Parse(await ana.GetStringAsync("/admin/historico"));
        var valor = historico.RootElement.GetProperty("carteira").GetProperty("valor");
        valor.GetProperty("data").GetString().Should().Be("2026-01-02");
        valor.GetProperty("total").GetDecimal().Should().Be(PosicaoFicticia.Total);
        using var dados = JsonDocument.Parse(await ana.GetStringAsync("/admin/conta/dados"));
        dados.RootElement.GetProperty("posicaoNaB3").GetProperty("ativos").GetArrayLength().Should().Be(4);

        var beto = await ClienteLogadoAsync(email: "beto@exemplo.com");
        using var doBeto = JsonDocument.Parse(await beto.GetStringAsync("/admin/historico"));
        doBeto.RootElement.GetProperty("carteira").GetProperty("valor").ValueKind.Should().Be(JsonValueKind.Null);
        (await beto.DeleteAsync("/admin/posicao")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await ana.DeleteAsync("/admin/posicao")).StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task Planeja_o_aporte_vincula_o_objetivo_e_so_explica_depois_de_ligar()
    {
        (await Cliente().PostAsJsonAsync("/admin/aporte/simular", new { })).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        var ana = await ClienteLogadoAsync(email: "ana@exemplo.com");
        (await ana.PostAsJsonAsync("/admin/aporte/simular", new { })).StatusCode.Should().Be(HttpStatusCode.Conflict);

        (await ana.PostAsync("/admin/extratos?fechar=false", Amostra())).EnsureSuccessStatusCode();
        (await ana.PostAsync("/admin/posicao", new MultipartFormDataContent { { new ByteArrayContent(PosicaoFicticia.Montar()), "arquivo", "posicao-2026-01-02.xlsx" } })).EnsureSuccessStatusCode();
        var metas = new Dictionary<string, decimal> { ["ABCD3"] = 50m, ["EFGH11"] = 30m };
        (await ana.PutAsJsonAsync("/admin/aporte/configuracao", new { percentual = 20, metas = new { ABCD3 = 90, EFGH11 = 20 } })).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await ana.PutAsJsonAsync("/admin/aporte/configuracao", new { percentual = 20, metas })).StatusCode.Should().Be(HttpStatusCode.NoContent);

        var pedido = new { aporte = 1000, travados = new Dictionary<string, decimal> { ["EFGH11"] = 1m } };
        var simulado = await (await ana.PostAsJsonAsync("/admin/aporte/simular", pedido)).Content.ReadFromJsonAsync<SimulacaoDoAporteJson>();
        simulado!.Percentual.Should().Be(20m);
        simulado.Sugerido.Should().Be(Math.Round(simulado.Entradas!.Value * 0.2m, 2));
        simulado.Compras.Select(c => c.Meta).Should().Equal(50m, 30m, 20m);
        simulado.Compras[1].Should().Match<CompraDoAporteJson>(c => c.Compra == 100m && c.Travado && !c.PrecoDaCotacao);

        (await ana.PostAsJsonAsync("/admin/aporte/planos", new { pedido, motivo = "Meta" })).StatusCode.Should().Be(HttpStatusCode.NoContent);
        var planos = await ana.GetFromJsonAsync<PlanosAcompanhados>("/admin/aporte/planos");
        planos!.PrecosDeHoje.Should().ContainKey("EFGH11");

        var vinculos = await ana.GetFromJsonAsync<VinculosDosObjetivos>("/admin/objetivos/vinculos");
        vinculos!.Titulos.Should().ContainSingle().Which.Titulo.Should().Be("CDB000");
        var carro = new { nome = "Carro", meta = 15000, guardado = 0, tipo = "Carro", titulos = new[] { "CDB000" }, percentualDaRendaFixa = 50, links = new[] { new { endereco = "https://exemplo.com/1", nome = "Prata" } } };
        (await ana.PostAsJsonAsync("/admin/objetivos", carro)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await ana.PostAsJsonAsync("/admin/objetivos", carro)).StatusCode.Should().Be(HttpStatusCode.Conflict);
        var objetivo = (await ana.GetFromJsonAsync<List<ObjetivoJson>>("/admin/objetivos"))!.Single();
        objetivo.Guardado.Should().Be(1000.75m);
        objetivo.PorMes.Should().Be(Math.Round(vinculos.RendaFixaPorMes!.Value / 2, 2));
        objetivo.Links.Should().Equal(new LinkDoObjetivo("https://exemplo.com/1", "Prata"));

        var pergunta = new { pedido, pergunta = "por quê?" };
        (await ana.PostAsJsonAsync("/admin/assistente/aporte", pergunta)).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        _assistente.Pedidos.Should().BeEmpty();
        (await ana.PutAsJsonAsync("/admin/assistente/preferencias", new { explicarAporte = true })).EnsureSuccessStatusCode();
        (await ana.PutAsJsonAsync("/admin/assistente/preferencias", new { sugerirAoImportar = true })).EnsureSuccessStatusCode();
        (await ana.PostAsJsonAsync("/admin/assistente/aporte", pergunta)).StatusCode.Should().Be(HttpStatusCode.OK);
        _assistente.Pedidos.Should().ContainSingle();

        using var dados = JsonDocument.Parse(await ana.GetStringAsync("/admin/conta/dados"));
        dados.RootElement.GetProperty("planosDeAporte").GetArrayLength().Should().Be(1);
        dados.RootElement.GetProperty("aporte").GetProperty("percentual").GetDecimal().Should().Be(20m);

        var beto = await ClienteLogadoAsync(email: "beto@exemplo.com");
        (await beto.GetFromJsonAsync<PlanosAcompanhados>("/admin/aporte/planos"))!.Planos.Should().BeEmpty();
        (await beto.DeleteAsync($"/admin/aporte/planos/{planos.Planos[0].Id}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Sugerir_ao_importar_comeca_desligado_e_so_chama_a_ia_depois_de_ligar()
    {
        var cliente = await ClienteLogadoAsync();
        (await cliente.PostAsync("/admin/extratos?fechar=false", Amostra())).EnsureSuccessStatusCode();

        var antes = await (await cliente.PostAsync("/admin/assistente/sugestoes/ao-importar", null)).Content.ReadFromJsonAsync<SugestoesAoImportar>();
        antes!.Ligado.Should().BeFalse();
        _assistente.Pedidos.Should().BeEmpty();

        (await cliente.PutAsJsonAsync("/admin/assistente/preferencias", new { sugerirAoImportar = true })).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await cliente.GetFromJsonAsync<PreferenciasDaIa>("/admin/assistente/preferencias"))!.SugerirAoImportar.Should().BeTrue();
        var depois = await (await cliente.PostAsync("/admin/assistente/sugestoes/ao-importar", null)).Content.ReadFromJsonAsync<SugestoesAoImportar>();
        depois!.Ligado.Should().BeTrue();
    }

    [Fact]
    public async Task Baixa_os_proprios_dados_em_json()
    {
        var cliente = await ClienteLogadoAsync(email: "ana@exemplo.com");
        (await cliente.PostAsync("/admin/extratos?fechar=false", Amostra())).EnsureSuccessStatusCode();

        using var dados = JsonDocument.Parse(await cliente.GetStringAsync("/admin/conta/dados"));

        dados.RootElement.GetProperty("usuario").GetProperty("email").GetString().Should().Be("ana@exemplo.com");
        dados.RootElement.GetProperty("transacoes").GetArrayLength().Should().BeGreaterThan(0);
        dados.RootElement.GetProperty("transacoes")[0].TryGetProperty("descricao", out _).Should().BeTrue();
    }

    [Fact]
    public async Task Apagar_a_conta_leva_os_dados_e_encerra_a_sessao()
    {
        var cliente = await ClienteLogadoAsync(email: "ana@exemplo.com");
        (await cliente.PostAsync("/admin/extratos?fechar=false", Amostra())).EnsureSuccessStatusCode();

        (await cliente.DeleteAsync("/admin/conta")).StatusCode.Should().Be(HttpStatusCode.NoContent);

        (await cliente.GetAsync("/admin/historico")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        var deNovo = await ClienteLogadoAsync(email: "ana@exemplo.com");
        using var json = JsonDocument.Parse(await deNovo.GetStringAsync("/admin/historico"));
        json.RootElement.GetProperty("transacoes").GetArrayLength().Should().Be(0);
    }

    [Fact]
    public async Task O_dono_herda_os_dados_de_antes_das_contas_ao_entrar_pela_primeira_vez()
    {
        Cliente();
        await using (var escopo = _fabrica!.Services.CreateAsyncScope())
        {
            await new RepositorioPostgres(escopo.ServiceProvider.GetRequiredService<BancoDoAdmin>())
                .AdicionarAsync([new Transacao(new DateOnly(2026, 10, 3), -80m, "Mercado antigo", TipoDeTransacao.Comum)]);
        }

        var outro = await ClienteLogadoAsync(email: "ana@exemplo.com");
        var dono = await ClienteLogadoAsync();

        using var doOutro = JsonDocument.Parse(await outro.GetStringAsync("/admin/historico"));
        using var doDono = JsonDocument.Parse(await dono.GetStringAsync("/admin/historico"));
        doOutro.RootElement.GetProperty("transacoes").GetArrayLength().Should().Be(0);
        doDono.RootElement.GetProperty("transacoes").EnumerateArray().Select(t => t.GetProperty("descricao").GetString()).Should().Contain("Mercado antigo");
    }

    [Fact]
    public async Task Sem_o_cabecalho_do_admin_a_requisicao_e_recusada_mesmo_com_cookie()
    {
        var cliente = await ClienteLogadoAsync();
        cliente.DefaultRequestHeaders.Remove(RotasDoAdmin.CabecalhoDoAdmin);

        (await cliente.GetAsync("/admin/historico")).StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Sair_encerra_a_sessao()
    {
        var cliente = await ClienteLogadoAsync();

        await cliente.PostAsync("/admin/acesso/sair", null);

        (await cliente.GetAsync("/admin/historico")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Adicionar_extrato_guarda_no_historico_e_fecha_o_mes_completo()
    {
        var cliente = await ClienteLogadoAsync();

        var primeira = await (await cliente.PostAsync("/admin/extratos", Amostra())).Content.ReadFromJsonAsync<ImportacaoJson>();
        var segunda = await (await cliente.PostAsync("/admin/extratos", Amostra())).Content.ReadFromJsonAsync<ImportacaoJson>();

        primeira.Should().Be(new ImportacaoJson(3, 0, "Fechamento de 2026-10 enviado por e-mail."));
        segunda.Should().Be(new ImportacaoJson(0, 3, "Fechamento de 2026-10 já tinha sido enviado."));
        _notificador.Enviados.Should().ContainSingle();
    }

    [Fact]
    public async Task O_historico_mostra_o_que_foi_importado_antes()
    {
        var cliente = await ClienteLogadoAsync();
        await cliente.PostAsync("/admin/extratos", Amostra());

        using var json = JsonDocument.Parse(await cliente.GetStringAsync("/admin/historico"));

        json.RootElement.GetProperty("meses").GetArrayLength().Should().Be(1);
        json.RootElement.GetProperty("painel").GetProperty("mes").GetInt32().Should().Be(10);
        json.RootElement.GetProperty("saldo").GetProperty("valor").GetDecimal().Should().Be(2376.55m);
        json.RootElement.GetProperty("transacoes").GetArrayLength().Should().Be(3);
        json.RootElement.GetProperty("carteira").GetProperty("produtos").GetArrayLength().Should().Be(1);
    }

    [Fact]
    public async Task Apaga_uma_transacao_com_os_dados_no_corpo_e_nunca_na_url()
    {
        var cliente = await ClienteLogadoAsync();
        await cliente.PostAsync("/admin/extratos", Amostra());
        var transacao = new { data = "2026-10-05", valor = -123.45m, descricao = "Compra no debito Mercado Exemplo" };

        var resposta = await cliente.PostAsJsonAsync("/admin/transacoes/apagar", transacao);
        var denovo = await cliente.PostAsJsonAsync("/admin/transacoes/apagar", transacao);

        resposta.StatusCode.Should().Be(HttpStatusCode.OK);
        denovo.StatusCode.Should().Be(HttpStatusCode.NotFound);
        using var json = JsonDocument.Parse(await cliente.GetStringAsync("/admin/historico"));
        json.RootElement.GetProperty("transacoes").GetArrayLength().Should().Be(2);
    }

    [Fact]
    public async Task Apaga_um_mes_inteiro_do_historico()
    {
        var cliente = await ClienteLogadoAsync();
        await cliente.PostAsync("/admin/extratos", Amostra());

        var resposta = await cliente.DeleteAsync("/admin/meses/2026-10");
        var invalido = await cliente.DeleteAsync("/admin/meses/outubro");

        (await resposta.Content.ReadFromJsonAsync<RemocaoJson>()).Should().Be(new RemocaoJson(3));
        invalido.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        using var json = JsonDocument.Parse(await cliente.GetStringAsync("/admin/historico"));
        json.RootElement.GetProperty("transacoes").GetArrayLength().Should().Be(0);
    }

    [Fact]
    public async Task Gera_o_pdf_de_um_mes_do_historico()
    {
        var cliente = await ClienteLogadoAsync();
        await cliente.PostAsync("/admin/extratos", Amostra());

        var resposta = await cliente.GetAsync("/admin/relatorio?mes=2026-10");
        var semDados = await cliente.GetAsync("/admin/relatorio?mes=2026-03");

        resposta.Content.Headers.ContentType!.MediaType.Should().Be("application/pdf");
        semDados.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Enviar_o_fechamento_de_novo_so_com_forcar()
    {
        var cliente = await ClienteLogadoAsync();
        await cliente.PostAsync("/admin/extratos", Amostra());

        var repetido = await cliente.PostAsync("/admin/fechamento?mes=2026-10", null);
        var forcado = await cliente.PostAsync("/admin/fechamento?mes=2026-10&forcar=true", null);

        repetido.StatusCode.Should().Be(HttpStatusCode.Conflict);
        (await forcado.Content.ReadFromJsonAsync<MensagemJson>())!.Mensagem.Should().Be("Fechamento de 2026-10 enviado por e-mail.");
        _notificador.Enviados.Should().HaveCount(2);
    }

    [Fact]
    public async Task Corrigir_a_categoria_vale_para_a_descricao_no_historico()
    {
        var cliente = await ClienteLogadoAsync();
        await cliente.PostAsync("/admin/extratos", Amostra());

        var resposta = await cliente.PutAsJsonAsync("/admin/categorias", new { descricao = "Compra no debito Mercado Exemplo", categoria = "Jogos" });
        var invalida = await cliente.PutAsJsonAsync("/admin/categorias", new { descricao = "Compra no debito Mercado Exemplo", categoria = "Inventada" });

        resposta.StatusCode.Should().Be(HttpStatusCode.NoContent);
        invalida.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        using var json = JsonDocument.Parse(await cliente.GetStringAsync("/admin/historico"));
        json.RootElement.GetProperty("transacoes").EnumerateArray()
            .Single(t => t.GetProperty("descricao").GetString() == "Compra no debito Mercado Exemplo")
            .GetProperty("categoria").GetString().Should().Be("Jogos");
    }

    [Fact]
    public async Task O_limite_do_grupo_volta_no_historico_com_o_gasto_do_mes()
    {
        var cliente = await ClienteLogadoAsync();
        await cliente.PostAsync("/admin/extratos", Amostra());

        (await cliente.PutAsJsonAsync("/admin/orcamentos", new { grupo = "Alimentação", limite = 1000m })).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await cliente.PutAsJsonAsync("/admin/orcamentos", new { grupo = "Inventado", limite = 10m })).StatusCode.Should().Be(HttpStatusCode.BadRequest);

        using var json = JsonDocument.Parse(await cliente.GetStringAsync("/admin/historico"));
        var orcamento = json.RootElement.GetProperty("orcamento").EnumerateArray().Single();
        orcamento.GetProperty("grupo").GetString().Should().Be("Alimentação");
        orcamento.GetProperty("limite").GetDecimal().Should().Be(1000m);
        json.RootElement.GetProperty("recorrentes").ValueKind.Should().Be(JsonValueKind.Array);
    }

    [Fact]
    public async Task Com_o_admin_ligado_a_demonstracao_continua_sem_guardar_nada()
    {
        var cliente = await ClienteLogadoAsync();

        (await cliente.PostAsync("/demonstracao/resumo", Amostra())).StatusCode.Should().Be(HttpStatusCode.OK);

        using var json = JsonDocument.Parse(await cliente.GetStringAsync("/admin/historico"));
        json.RootElement.GetProperty("transacoes").GetArrayLength().Should().Be(0);
    }

    [Fact]
    public async Task Sem_admin_configurado_as_rotas_do_admin_nao_existem()
    {
        (await Cliente(comAdmin: false).GetAsync("/admin/historico")).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task As_rotas_de_email_da_demonstracao_nao_existem_mais()
    {
        var resposta = await Cliente(comAdmin: false).PostAsync("/demonstracao/email/codigo", new StringContent("{}"));

        resposta.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task O_limite_por_ip_vale_no_login_mas_nao_derruba_o_painel()
    {
        var cliente = await ClienteLogadoAsync(limite: 2);

        for (var i = 0; i < 5; i++)
        {
            (await cliente.GetAsync("/admin/historico")).StatusCode.Should().Be(HttpStatusCode.OK);
        }

        (await cliente.GetAsync("/admin/google/entrar")).StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
    }

    [Fact]
    public async Task Num_lote_o_extrato_pode_entrar_sem_mandar_o_fechamento()
    {
        var cliente = await ClienteLogadoAsync();

        (await cliente.PostAsync("/admin/extratos?fechar=false", Amostra())).EnsureSuccessStatusCode();

        _notificador.Enviados.Should().BeEmpty();
    }

    [Fact]
    public async Task Extrato_do_itau_em_pdf_mandado_como_fatura_volta_marcado_e_entra_como_extrato()
    {
        var pdf = await File.ReadAllBytesAsync(Path.Combine(AppContext.BaseDirectory, "samples", "itau-extrato.pdf"));
        MultipartFormDataContent Arquivo() => new() { { new ByteArrayContent(pdf), "arquivo", "extrato.pdf" } };
        var cliente = await ClienteLogadoAsync();

        var comoFatura = await cliente.PostAsync("/admin/faturas", Arquivo());
        comoFatura.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await comoFatura.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("extrato").GetBoolean().Should().BeTrue();

        var comoExtrato = await cliente.PostAsync("/admin/extratos?fechar=false", Arquivo());
        comoExtrato.StatusCode.Should().Be(HttpStatusCode.OK);
        (await comoExtrato.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("transacoesNovas").GetInt32().Should().Be(6);
    }

    [Fact]
    public async Task Fatura_exige_sessao_e_recusa_arquivo_que_nao_e_fatura()
    {
        MultipartFormDataContent Arquivo() => new() { { new ByteArrayContent([1, 2, 3]), "arquivo", "fatura.pdf" } };

        (await Cliente().PostAsync("/admin/faturas", Arquivo())).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await (await ClienteLogadoAsync()).PostAsync("/admin/faturas", Arquivo())).StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
    }

    [Fact]
    public async Task Fatura_aberta_exige_sessao_guarda_provisorias_e_nao_duplica()
    {
        var hoje = DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-1);
        var corpo = new { compras = new[] { new { data = hoje, descricao = "Loja Modelo", valor = -12.34m } } };
        (await Cliente().PostAsJsonAsync("/admin/faturas/aberta", corpo)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var cliente = await ClienteLogadoAsync();
        var primeira = await (await cliente.PostAsJsonAsync("/admin/faturas/aberta", corpo)).Content.ReadFromJsonAsync<JsonElement>();
        var segunda = await (await cliente.PostAsJsonAsync("/admin/faturas/aberta", corpo)).Content.ReadFromJsonAsync<JsonElement>();

        primeira.GetProperty("transacoesNovas").GetInt32().Should().Be(1);
        segunda.GetProperty("transacoesNovas").GetInt32().Should().Be(0);
        segunda.GetProperty("duplicadas").GetInt32().Should().Be(1);
        var historico = await cliente.GetFromJsonAsync<JsonElement>("/admin/historico");
        historico.GetProperty("transacoes").EnumerateArray().Should().ContainSingle().Which.GetProperty("provisoria").GetBoolean().Should().BeTrue();
        (await cliente.PostAsJsonAsync("/admin/faturas/aberta", new { })).StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
    }

    [Fact]
    public async Task Muda_a_categoria_e_oculta_uma_transacao()
    {
        var cliente = await ClienteLogadoAsync();
        await cliente.PostAsync("/admin/extratos", Amostra());
        async Task<JsonElement> CompraAsync() => JsonDocument.Parse(await cliente.GetStringAsync("/admin/historico")).RootElement
            .GetProperty("transacoes").EnumerateArray().Single(t => t.GetProperty("valor").GetDecimal() == -123.45m);
        var chave = (await CompraAsync()).GetProperty("chave").GetString();

        (await cliente.PutAsJsonAsync("/admin/transacoes/categoria", new { chave, categoria = "Jogos" })).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await cliente.PutAsJsonAsync("/admin/transacoes/oculta", new { chave, oculta = true })).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await cliente.PutAsJsonAsync("/admin/transacoes/categoria", new { chave, categoria = "Inventada" })).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await cliente.PutAsJsonAsync("/admin/transacoes/oculta", new { chave = "x", oculta = true })).StatusCode.Should().Be(HttpStatusCode.NotFound);

        var compra = await CompraAsync();
        compra.GetProperty("categoria").GetString().Should().Be("Jogos");
        compra.GetProperty("oculta").GetBoolean().Should().BeTrue();
        using var json = JsonDocument.Parse(await cliente.GetStringAsync("/admin/historico"));
        json.RootElement.GetProperty("meses")[0].GetProperty("saidas").GetDecimal().Should().Be(0m);
    }

    [Fact]
    public async Task Extrato_e_fatura_do_nubank_entram_separados_sem_mandar_fechamento()
    {
        var cliente = await ClienteLogadoAsync();
        MultipartFormDataContent Arquivo(byte[] conteudo, string nome) => new() { { new ByteArrayContent(conteudo), "arquivo", nome } };
        var conta = File.ReadAllBytes(Path.Combine(AppContext.BaseDirectory, "samples", "nubank-conta.csv"));

        (await cliente.PostAsync("/admin/extratos", Arquivo(conta, "conta.csv"))).StatusCode.Should().Be(HttpStatusCode.OK);
        (await cliente.PostAsync("/admin/faturas", Arquivo("date,title,amount\n2024-05-31,Uber,\"12,99\"\n"u8.ToArray(), "Nubank_2024-06-22.csv")))
            .StatusCode.Should().Be(HttpStatusCode.OK);

        _notificador.Enviados.Should().BeEmpty();
        using var json = JsonDocument.Parse(await cliente.GetStringAsync("/admin/historico"));
        json.RootElement.GetProperty("transacoes").EnumerateArray().Should().OnlyContain(t => t.GetProperty("banco").GetString() == "Nubank");
        json.RootElement.GetProperty("faturas")[0].GetProperty("banco").GetString().Should().Be("Nubank");
        json.RootElement.GetProperty("saldo").ValueKind.Should().Be(JsonValueKind.Null);
    }

    private async Task<string> CriarTokenAsync(HttpClient logado)
    {
        var resposta = await logado.PostAsJsonAsync("/admin/atalho/tokens", new { nome = "iPhone" });
        resposta.StatusCode.Should().Be(HttpStatusCode.OK);
        return (await resposta.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("token").GetString()!;
    }

    private HttpClient ClienteDoAtalho(string? token)
    {
        var cliente = Cliente();
        if (token is not null)
        {
            cliente.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", token);
        }

        return cliente;
    }

    [Fact]
    public async Task O_atalho_registra_a_compra_provisoria_e_devolve_o_json_dela()
    {
        var logado = await ClienteLogadoAsync();
        var token = await CriarTokenAsync(logado);

        var resposta = await ClienteDoAtalho(token).PostAsJsonAsync(
            "/admin/atalho/lancamentos", new { valor = "R$ 12,34", estabelecimento = "Padaria Exemplo", cartao = "Inter" });

        resposta.StatusCode.Should().Be(HttpStatusCode.OK);
        var json = await resposta.Content.ReadFromJsonAsync<JsonElement>();
        json.GetProperty("valor").GetDecimal().Should().Be(12.34m);
        json.GetProperty("estabelecimento").GetString().Should().Be("Padaria Exemplo");
        json.GetProperty("cartao").GetString().Should().Be("Inter");
        json.GetProperty("categoria").GetString().Should().NotBeNullOrEmpty();
        json.GetProperty("status").GetInt32().Should().Be(200);

        var historico = await logado.GetFromJsonAsync<JsonElement>("/admin/historico");
        historico.GetProperty("transacoes").EnumerateArray().Should().ContainSingle(t => t.GetProperty("provisoria").GetBoolean());
        var tokens = await logado.GetFromJsonAsync<JsonElement>("/admin/atalho/tokens");
        tokens[0].GetProperty("usadoEm").ValueKind.Should().NotBe(JsonValueKind.Null);
        tokens[0].TryGetProperty("token", out _).Should().BeFalse();
    }

    [Fact]
    public async Task O_widget_le_o_livre_do_mes_com_o_mesmo_token_do_atalho()
    {
        var logado = await ClienteLogadoAsync();
        var token = await CriarTokenAsync(logado);
        var atalho = ClienteDoAtalho(token);
        (await atalho.PostAsJsonAsync("/admin/atalho/lancamentos", new { valor = "R$ 10,00", estabelecimento = "Loja" })).EnsureSuccessStatusCode();

        var resumo = await atalho.GetFromJsonAsync<JsonElement>("/admin/atalho/resumo");

        resumo.GetProperty("gastoAteAgora").GetDecimal().Should().Be(10m);
        resumo.GetProperty("gastoDeHoje").GetDecimal().Should().Be(10m);
        resumo.GetProperty("restaHoje").GetDecimal().Should().Be(resumo.GetProperty("limiteDeHoje").GetDecimal() - 10m);
        resumo.GetProperty("diasQueFaltam").GetInt32().Should().BeGreaterThanOrEqualTo(0);
        resumo.TryGetProperty("percentualUsado", out _).Should().BeTrue();
        resumo.GetProperty("ultimosSeteDias").EnumerateArray().Select(d => d.GetDecimal()).Should().HaveCount(7).And.EndWith(10m);
        resumo.TryGetProperty("contraMesPassado", out _).Should().BeTrue();
        (await ClienteDoAtalho(null).GetAsync("/admin/atalho/resumo")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await logado.GetAsync("/admin/atalho/resumo")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task O_agendador_pede_o_resumo_semanal_com_o_token_do_atalho()
    {
        var logado = await ClienteLogadoAsync();
        var token = await CriarTokenAsync(logado);

        (await ClienteDoAtalho(null).PostAsync("/admin/atalho/resumo-semanal", null)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await ClienteDoAtalho(token).PostAsync("/admin/atalho/resumo-semanal", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        _notificadorSemanal.Enviados.Should().ContainSingle().Which[0].Should().StartWith("Sua semana de ");
    }

    [Fact]
    public async Task Cada_conta_ativa_ve_e_desativa_so_os_proprios_aparelhos()
    {
        (await Cliente().GetAsync("/admin/notificacoes")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        var ana = await ClienteLogadoAsync(email: "ana@exemplo.com");
        var beto = await ClienteLogadoAsync(email: "beto@exemplo.com");
        var celular = new { endereco = "https://push.exemplo/ana", chavePublica = "chave", segredo = "segredo" };

        (await ana.PostAsJsonAsync("/admin/notificacoes/ativar", celular with { endereco = "http://interno" })).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await ana.PostAsJsonAsync("/admin/notificacoes/ativar", celular)).StatusCode.Should().Be(HttpStatusCode.NoContent);

        (await ana.GetStringAsync("/admin/notificacoes")).Should().Be("""{"chavePublica":"chave-publica","aparelhos":["https://push.exemplo/ana"],"desligados":[],"comBanco":false}""");
        (await beto.GetStringAsync("/admin/notificacoes")).Should().Contain("\"aparelhos\":[]");
        (await ana.GetStringAsync("/admin/conta/dados")).Should().Contain("https://push.exemplo/ana").And.NotContain("segredo");

        await ana.PostAsJsonAsync("/admin/notificacoes/desativar", new { endereco = celular.endereco });
        (await ana.GetStringAsync("/admin/notificacoes")).Should().Contain("\"aparelhos\":[]");
    }

    [Fact]
    public async Task O_resumo_semanal_avisa_o_celular_de_cada_conta_com_a_semana_dela()
    {
        var dono = await ClienteLogadoAsync();
        var token = await CriarTokenAsync(dono);
        foreach (var (email, compras) in new[] { ("ana@exemplo.com", 2), ("beto@exemplo.com", 1) })
        {
            var cliente = await ClienteLogadoAsync(email: email);
            await cliente.PostAsJsonAsync("/admin/notificacoes/ativar", new { endereco = $"https://push.exemplo/{email}", chavePublica = "c", segredo = "s" });
            var hoje = DateOnly.FromDateTime(new RelogioDeBrasilia().GetLocalNow().DateTime);
            var domingo = hoje.AddDays(-(((int)hoje.DayOfWeek + 6) % 7) - 1);
            await cliente.PostAsJsonAsync("/admin/faturas/aberta", new
            {
                compras = Enumerable.Range(1, compras).Select(i => new { data = domingo, descricao = $"Loja {i}", valor = -10m * i }),
            });
        }

        _push.Enviados.Clear();

        (await ClienteDoAtalho(token).PostAsync("/admin/atalho/resumo-semanal", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);

        _push.Enviados.Select(e => (e.Endereco, e.Aviso.Texto)).Should().BeEquivalentTo(new[]
        {
            ("https://push.exemplo/ana@exemplo.com", "2 compras na semana. Toque para ver."),
            ("https://push.exemplo/beto@exemplo.com", "1 compra na semana. Toque para ver."),
        });
    }

    [Fact]
    public async Task O_resumo_diario_avisa_uma_vez_so_quem_tem_transacao()
    {
        var dono = await ClienteLogadoAsync();
        var token = await CriarTokenAsync(dono);
        await ClienteDoAtalho(token).PostAsJsonAsync("/admin/atalho/lancamentos", new { valor = "R$ 10,00", estabelecimento = "Padaria" });
        await dono.PostAsJsonAsync("/admin/notificacoes/ativar", new { endereco = "https://push.exemplo/dono", chavePublica = "c", segredo = "s" });
        var semCompra = await ClienteLogadoAsync(email: "ana@exemplo.com");
        await semCompra.PostAsJsonAsync("/admin/notificacoes/ativar", new { endereco = "https://push.exemplo/ana", chavePublica = "c", segredo = "s" });
        _push.Enviados.Clear();

        (await ClienteDoAtalho(null).PostAsync("/admin/atalho/resumo-diario", null)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await ClienteDoAtalho(token).PostAsync("/admin/atalho/resumo-diario", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        _push.Enviados.Should().ContainSingle().Which.Endereco.Should().Be("https://push.exemplo/dono");

        (await dono.PutAsJsonAsync("/admin/notificacoes/avisos", new { tipo = "Dia", ligado = false })).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await dono.PutAsJsonAsync("/admin/notificacoes/avisos", new { tipo = "1", ligado = false })).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await dono.GetStringAsync("/admin/notificacoes")).Should().Contain("\"desligados\":[\"Dia\"]");
        (await dono.GetStringAsync("/admin/conta/dados")).Should().Contain("\"avisosDesligados\":[\"Dia\"]");
        await ClienteDoAtalho(token).PostAsync("/admin/atalho/resumo-diario", null);
        _push.Enviados.Should().ContainSingle();
    }

    [Fact]
    public async Task O_teste_de_aviso_diz_se_chegou()
    {
        var ana = await ClienteLogadoAsync(email: "ana@exemplo.com");
        (await (await ana.PostAsync("/admin/notificacoes/testar", null)).Content.ReadAsStringAsync()).Should().Be("""{"recebido":false}""");

        await ana.PostAsJsonAsync("/admin/notificacoes/ativar", new { endereco = "https://push.exemplo/ana", chavePublica = "c", segredo = "s" });
        (await (await ana.PostAsync("/admin/notificacoes/testar", null)).Content.ReadAsStringAsync()).Should().Be("""{"recebido":true}""");
    }

    [Fact]
    public async Task A_conexao_com_o_banco_e_so_do_dono_e_so_com_as_chaves()
    {
        var dono = await ClienteLogadoAsync();
        var token = await CriarTokenAsync(dono);
        (await dono.GetStringAsync("/admin/banco")).Should().Contain("\"ligada\":false");
        (await dono.PostAsync("/admin/banco", null)).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await ClienteDoAtalho(token).PostAsync("/admin/atalho/banco", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await ClienteDoAtalho(null).PostAsync("/admin/atalho/banco", null)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        var ana = await ClienteLogadoAsync(email: "ana@exemplo.com");
        (await ana.PostAsync("/admin/banco", null)).StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task O_admin_adiciona_e_esquece_um_recorrente()
    {
        var logado = await ClienteLogadoAsync();
        (await logado.PostAsync("/admin/extratos?fechar=false", Amostra())).EnsureSuccessStatusCode();

        (await logado.PutAsJsonAsync("/admin/recorrentes", new { descricao = "Aluguel Exemplo", valor = 1500m, dia = 5 })).StatusCode.Should().Be(HttpStatusCode.NoContent);
        var recorrentes = (await logado.GetFromJsonAsync<JsonElement>("/admin/historico")).GetProperty("recorrentes");
        var aluguel = recorrentes.EnumerateArray().Single(r => r.GetProperty("descricao").GetString() == "Aluguel Exemplo");
        aluguel.GetProperty("sugerido").GetBoolean().Should().BeFalse();
        aluguel.GetProperty("valor").GetDecimal().Should().Be(1500m);

        (await logado.PutAsJsonAsync("/admin/recorrentes", new { descricao = "Aluguel", valor = -1m, dia = 5 })).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await logado.PostAsJsonAsync("/admin/recorrentes/remover", new { descricao = "aluguel exemplo" })).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await logado.PostAsJsonAsync("/admin/recorrentes/remover", new { descricao = "aluguel exemplo" })).StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task O_atalho_sem_token_valido_recebe_401_e_a_sessao_nao_basta()
    {
        var logado = await ClienteLogadoAsync();
        var compra = new { valor = "R$ 10,00", estabelecimento = "Loja" };

        (await ClienteDoAtalho(null).PostAsJsonAsync("/admin/atalho/lancamentos", compra)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        var semToken = await ClienteDoAtalho("hds_errado").PostAsJsonAsync("/admin/atalho/lancamentos", compra);
        semToken.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await semToken.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("mensagem").GetString().Should().Contain("token");
        (await logado.PostAsJsonAsync("/admin/atalho/lancamentos", compra)).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Com_um_token_criado_outro_recebe_409()
    {
        var logado = await ClienteLogadoAsync();
        await CriarTokenAsync(logado);

        (await logado.PostAsJsonAsync("/admin/atalho/tokens", new { nome = "Outro" })).StatusCode.Should().Be(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task Token_revogado_para_de_valer()
    {
        var logado = await ClienteLogadoAsync();
        var token = await CriarTokenAsync(logado);
        var id = (await logado.GetFromJsonAsync<JsonElement>("/admin/atalho/tokens"))[0].GetProperty("id").GetInt32();

        (await logado.DeleteAsync($"/admin/atalho/tokens/{id}")).StatusCode.Should().Be(HttpStatusCode.NoContent);

        (await ClienteDoAtalho(token).PostAsJsonAsync("/admin/atalho/lancamentos", new { valor = "R$ 10,00", estabelecimento = "Loja" }))
            .StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task O_atalho_com_valor_invalido_recebe_400()
    {
        var token = await CriarTokenAsync(await ClienteLogadoAsync());

        var resposta = await ClienteDoAtalho(token).PostAsJsonAsync("/admin/atalho/lancamentos", new { valor = "abc", estabelecimento = "Loja" });

        resposta.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        var problema = await resposta.Content.ReadFromJsonAsync<JsonElement>();
        problema.GetProperty("mensagem").GetString().Should().NotBeNullOrWhiteSpace();
        problema.GetProperty("valor").GetString().Should().Be("abc");
        problema.GetProperty("estabelecimento").GetString().Should().Be("Loja");
        problema.GetProperty("status").GetInt32().Should().Be(400);
    }

    [Fact]
    public async Task So_logado_cria_ou_lista_tokens()
    {
        var cliente = Cliente();

        (await cliente.PostAsJsonAsync("/admin/atalho/tokens", new { nome = "x" })).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await cliente.GetAsync("/admin/atalho/tokens")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }
}
