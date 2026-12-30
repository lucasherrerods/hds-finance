using System.Threading.RateLimiting;
using HdsFinance.Api.Demonstracao;
using HdsFinance.Application.Acesso;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Assistente;
using HdsFinance.Application.Categorias;
using HdsFinance.Application.Extratos;
using HdsFinance.Domain;
using HdsFinance.Infrastructure.Acesso;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace HdsFinance.Api.Admin;

/// <summary>Categorias são as que dá para escolher ao corrigir uma transação.</summary>
public sealed record HistoricoJson(
    IReadOnlyList<MesJson> Meses, PainelJson? Painel, IReadOnlyList<TransacaoJson> Transacoes, IReadOnlyList<string> Categorias,
    SaldoJson? Saldo, IReadOnlyList<FaturaJson> Faturas, IReadOnlyList<GrupoDeCategoria> Grupos,
    IReadOnlyList<OrcamentoJson> Orcamento, IReadOnlyList<RecorrenteJson> Recorrentes, ProjecaoJson? Projecao, CarteiraJson Carteira,
    IReadOnlyList<RetrospectivaJson> Retrospectivas, IReadOnlyList<AnomaliaJson> Anomalias)
{
    /// <summary>O saldo de cada conta importada; o Saldo de cima continua sendo o do Inter.</summary>
    public IReadOnlyList<SaldoJson> Saldos { get; init; } = [];

    public OrcamentoJson? OrcamentoTotal { get; init; }

    public OrcamentoJson? LimiteDoCartao { get; init; }
}

/// <summary>O que o widget do iPhone mostra. Nulos quando não há movimento no mês de hoje.</summary>
public sealed record WidgetJson(decimal? Livre, decimal? LivrePorDia, int? PercentualUsado, int? DiasQueFaltam, decimal? GastoAteAgora,
    decimal? GastoDeHoje = null, decimal? LimiteDeHoje = null, decimal? RestaHoje = null,
    IReadOnlyList<decimal>? UltimosSeteDias = null, int? ContraMesPassado = null);

public sealed record OrcamentoJson(string Grupo, decimal Limite, decimal Gasto, decimal Percentual, string Situacao)
{
    public static OrcamentoJson De(OrcamentoDoGrupo o) => new(o.Grupo, o.Limite, o.Gasto, o.Percentual, o.Situacao.ToString());
}

/// <summary>Sugerido: achado pela repetição e ainda sem resposta do admin.</summary>
public sealed record RecorrenteJson(string Descricao, string Categoria, string Grupo, decimal Valor, int Dia, string Situacao, decimal? ValorNoMes, bool Sugerido);

/// <summary>Ignorada tira a sugestão; sem ela, confirma ou adiciona. Para adicionar, valor e dia são obrigatórios.</summary>
public sealed record RecorrenteDefinidaJson(string? Descricao, bool? Ignorada, decimal? Valor, int? Dia);

public sealed record DescricaoJson(string? Descricao);

public sealed record ProjecaoJson(int Ano, int Mes, int DiasPassados, int DiasNoMes, decimal GastoAteAgora, decimal GastoProjetado,
    decimal RecorrentesPendentes, decimal EntradasPrevistas, decimal InvestidoNoMes, decimal SobraProjetada,
    decimal Livre, decimal LivrePorDia, decimal SaldoProjetado, decimal GastoDosProximosDias);

/// <summary>Limite nulo ou zero tira o limite do grupo.</summary>
public sealed record LimiteJson(string Grupo, decimal? Limite);

public sealed record FaturaJson(DateOnly Vencimento, decimal? Total, decimal Gasto, bool? Paga, IReadOnlyList<TransacaoJson> Compras, string Banco,
    IReadOnlyList<GastoJson> GastosPorCategoria, bool Aberta);

public sealed record SaldoJson(decimal Valor, DateOnly Em, bool Informado, decimal? AntesDoHistorico, string Banco = nameof(HdsFinance.Domain.Banco.Inter));

public sealed record CorrecaoJson(string Descricao, string Categoria);

/// <summary>Fechamento nulo para quem não recebe e-mail.</summary>
public sealed record ImportacaoJson(int TransacoesNovas, int Duplicadas, string? Fechamento);

/// <summary>Dono: só ele recebe e-mail, porque o Resend sem domínio verificado só entrega para ele.</summary>
public sealed record UsuarioJson(string Email, string Nome, string? Foto, bool Dono, DateTimeOffset Desde);

/// <summary>A transação como está guardada, sem as contas do painel.</summary>
public sealed record TransacaoExportadaJson(DateOnly Data, string Descricao, decimal Valor, string Tipo, string? Categoria, bool Oculta, string Banco);

public sealed record DadosDaContaJson(
    UsuarioJson Usuario, IReadOnlyList<TransacaoExportadaJson> Transacoes, IReadOnlyDictionary<string, decimal> Orcamentos,
    IReadOnlyList<RecorrenteDefinida> Recorrentes, IReadOnlyList<CategoriaAprendida> CategoriasAprendidas,
    IReadOnlyList<AparelhoExportadoJson> Aparelhos, IReadOnlyList<string> AvisosDesligados,
    IReadOnlyList<ObjetivoJson> Objetivos, PreferenciasDaIa Preferencias, PosicaoExportadaJson? PosicaoNaB3, CustosDaCarteira Custos,
    ConfiguracaoDoAporte Aporte, IReadOnlyList<PlanoDeAporte> PlanosDeAporte);

public sealed record PosicaoExportadaJson(DateOnly Data, IReadOnlyList<AtivoJson> Ativos);

/// <summary>Preço médio na bolsa, total aplicado na renda fixa. Sem valor, apaga o que foi informado.</summary>
public sealed record CustoJson(string? Chave, decimal? Valor);

/// <summary>O que a pessoa preenche. O tipo é o nome do enum.</summary>
public sealed record ObjetivoPedidoJson(string? Nome, decimal Meta, decimal Guardado, DateOnly? Prazo, decimal? PorMes, string? Tipo,
    IReadOnlyList<string?>? Titulos = null, int? PercentualDaRendaFixa = null, IReadOnlyList<LinkJson?>? Links = null);

public sealed record LinkJson(string? Endereco, string? Nome, string? Foto = null);

/// <summary>Imagem em data URL: o navegador não carrega nada do site do link.</summary>
public sealed record PreviaJson(string? Titulo, string? Imagem);

public sealed record ObjetivoJson(
    int Id, string Nome, decimal Meta, decimal Guardado, DateOnly? Prazo, decimal? PorMes, string Tipo, decimal Falta, int Percentual, bool Realizado,
    decimal? PorMesNecessario, bool? ChegaNoPrazo, DateOnly? Previsao, bool Vencido,
    IReadOnlyList<string> Titulos, int? PercentualDaRendaFixa, IReadOnlyList<LinkDoObjetivo> Links);

public sealed record GuardarJson(decimal Valor);

/// <summary>O que vier nulo fica como está.</summary>
public sealed record PreferenciasPedidoJson(bool? SugerirAoImportar, bool? ExplicarAporte);

/// <summary>Quantidade em cotas. A renda fixa é uma linha só, com a chave RENDA_FIXA.</summary>
public sealed record CompraDoAporteJson(
    string Chave, string Nome, string? Codigo, string Classe, decimal? Preco, bool PrecoDaCotacao, decimal ValorHoje, decimal PercentualHoje, decimal Meta,
    decimal Quantidade, decimal Compra, decimal PercentualDepois, bool Travado);

/// <summary>Sugerido e as entradas são nulos sem extrato; Livre, sem movimento no mês de hoje.</summary>
public sealed record SimulacaoDoAporteJson(
    decimal Aporte, decimal Percentual, string? MesDaBase, decimal? Entradas, decimal? Sugerido, decimal? Livre, DateOnly DataDaPosicao, decimal TotalHoje, decimal Sobra,
    IReadOnlyList<CompraDoAporteJson> Compras);

public sealed record PlanoParaGuardarJson(PedidoDeAporte? Pedido, string? Motivo);

public sealed record PerguntaDoAporteJson(PedidoDeAporte? Pedido, string? Pergunta, IReadOnlyList<MensagemDoChatJson?>? Anteriores = null);

/// <summary>Sem as chaves do aparelho: elas só servem para cifrar os avisos.</summary>
public sealed record AparelhoExportadoJson(string Endereco, DateTimeOffset Desde);

/// <summary>A chave é nula quando o servidor não tem notificações. Os endereços dizem se este navegador já está ativo na conta.</summary>
public sealed record NotificacoesJson(string? ChavePublica, IReadOnlyList<string> Aparelhos, IReadOnlyList<string> Desligados, bool ComBanco);

public sealed record TesteDeAvisoJson(bool Recebido);

/// <summary>Ligada é falso sem as chaves do serviço ou fora da conta do dono: a tela não mostra nada.</summary>
public sealed record BancoJson(bool Ligada, DateTimeOffset? SucessoEm = null, DateTimeOffset? BancoLidoEm = null, DateTimeOffset? VenceEm = null, string? Problema = null, DateOnly? FaturaQueNaoFechou = null);

public sealed record SincronizacaoJson(int Novas, bool MuitoRecente);

/// <summary>Tipo é Limite, Dia, Semana ou Fechamento.</summary>
public sealed record AvisoLigadoJson(string? Tipo, bool Ligado);

public sealed record AparelhoJson(string? Endereco, string? ChavePublica, string? Segredo);

public sealed record CategoriaDaTransacaoJson(string Chave, string? Categoria);

public sealed record OcultaJson(string Chave, bool Oculta);

public sealed record RemocaoJson(int Apagadas);

public sealed record AlertaJson(string Tipo, string Assunto, decimal Valor, decimal? Referencia, string Texto);

/// <summary>Comentário nulo quando a IA não está configurada ou não respondeu; os alertas vêm sempre.</summary>
public sealed record AnaliseJson(int Ano, int Mes, string? Comentario, IReadOnlyList<AlertaJson> Alertas);

/// <summary>As mensagens anteriores do chat vêm da tela: a api não guarda a conversa.</summary>
public sealed record PerguntaJson(string? Pergunta, IReadOnlyList<MensagemDoChatJson?>? Anteriores = null);

public sealed record MensagemDoChatJson(bool DaPessoa, string? Texto);

public sealed record RespostaJson(string Resposta, IReadOnlyList<ItemDaResposta>? Itens = null, IReadOnlyList<string>? Proximas = null);

/// <summary>O que o atalho do iPhone manda: o valor vem como texto, do jeito que a Carteira mostra.</summary>
public sealed record CompraDoAtalhoJson(string? Valor, string? Estabelecimento, string? Cartao);

/// <summary>A compra como ficou guardada, curta para o atalho mostrar inteira numa notificação.</summary>
public sealed record CompraDoAtalhoRegistradaJson(decimal Valor, string Estabelecimento, string? Cartao, string Categoria, int Status);

/// <summary>As compras que a pessoa conferiu nos prints. O print em si nunca sai do navegador.</summary>
public sealed record FaturaAbertaJson(IReadOnlyList<CompraLidaJson>? Compras);

/// <summary>Compra é negativa e estorno é positivo; a parcela vem na descrição, como "Loja Parcela 2 de 3".</summary>
public sealed record CompraLidaJson(DateOnly Data, string? Descricao, decimal Valor);

public sealed record NovoTokenJson(string? Nome);

public sealed record TokenJson(int Id, string Nome, DateTimeOffset CriadoEm, DateTimeOffset? UsadoEm);

/// <summary>O token só aparece aqui, uma vez.</summary>
public sealed record TokenCriadoJson(int Id, string Nome, DateTimeOffset CriadoEm, string Token);

public sealed record TransacaoParaApagarJson(DateOnly Data, decimal Valor, string Descricao);

/// <summary>Rotas das contas: quem entra com o Google vê e muda só os próprios dados, guardados no Postgres.</summary>
public static class RotasDoAdmin
{
    public const string CookieDaSessao = "hds_admin_sessao";
    public const string CookieDoEstado = "hds_google_estado";
    public const string CookieDoDestino = "hds_google_destino";
    public const string PoliticaDoLogin = "login";
    public const string DestinoSalvar = "salvar";

    /// <summary>As rotas que o atalho do iPhone chama com o token dele; o resto do /admin só abre com a sessão.</summary>
    private static readonly HashSet<string> RotasDoToken =
        ["/admin/atalho/lancamentos", "/admin/atalho/resumo", "/admin/atalho/resumo-semanal", "/admin/atalho/resumo-diario", "/admin/atalho/banco"];

    /// <summary>
    /// Toda rota do admin exige este cabeçalho. Um site de fora não consegue mandá-lo sem passar pelo CORS,
    /// então o cookie sozinho não basta para agir em nome do admin.
    /// </summary>
    public const string CabecalhoDoAdmin = "X-Hds-Admin";

    /// <summary>
    /// Descobre de quem é a requisição antes de qualquer serviço ser montado: os repositórios e as regras
    /// aprendidas já nascem filtrados pela conta. As rotas do atalho aceitam só o token; as outras, só a sessão.
    /// </summary>
    public static IApplicationBuilder UsarContas(this IApplicationBuilder app) => app.Use(async (contexto, proximo) =>
    {
        if (contexto.Request.Path.StartsWithSegments("/admin"))
        {
            await IdentificarAsync(contexto);
        }

        await proximo(contexto);
    });

    private static async Task IdentificarAsync(HttpContext contexto)
    {
        var servicos = contexto.RequestServices;
        var cancelamento = contexto.RequestAborted;
        Guid? id;
        if (RotasDoToken.Contains(contexto.Request.Path.Value?.TrimEnd('/') ?? string.Empty))
        {
            var autorizacao = contexto.Request.Headers.Authorization.ToString();
            var token = autorizacao.StartsWith("Bearer ", StringComparison.Ordinal) ? autorizacao["Bearer ".Length..].Trim() : string.Empty;
            id = await servicos.GetRequiredService<TokensDoAtalho>().DonoAsync(token, cancelamento);
        }
        else
        {
            id = servicos.GetRequiredService<AcessoComGoogle>().AbrirSessao(contexto.Request.Cookies[CookieDaSessao]);
        }

        // A conta pode ter sido apagada com a sessão ainda no navegador.
        if (id is { } conta && await servicos.GetRequiredService<IRepositorioDeUsuarios>().ObterAsync(conta, cancelamento) is { } usuario)
        {
            var dono = servicos.GetRequiredService<ConfiguracaoDoDono>().Email is { Length: > 0 } email
                && string.Equals(email.Trim(), usuario.Email, StringComparison.OrdinalIgnoreCase);
            servicos.GetRequiredService<UsuarioAtual>().Definir(usuario.Id, dono);
        }
    }

    public static void MapearAdmin(this IEndpointRouteBuilder app)
    {
        // O navegador vai e volta do Google numa navegação comum, sem o cabeçalho do admin.
        var google = app.MapGroup("/admin/google").RequireRateLimiting(PoliticaDoLogin);
        google.MapGet("/entrar", EntrarComGoogle);
        google.MapGet("/retorno", RetornoDoGoogleAsync);

        var admin = app.MapGroup("/admin")
            .DisableAntiforgery()
            .AddEndpointFilter(ExigirCabecalhoAsync);

        var acesso = admin.MapGroup("/acesso");
        acesso.MapPost("/sair", Sair);
        acesso.MapGet("/sessao", SessaoAsync);

        // O atalho do iPhone não tem a sessão: entra com o próprio token, que só serve para estas rotas.
        var atalho = admin.MapGroup("/atalho").AddEndpointFilter(ExigirTokenDoAtalhoAsync);
        atalho.MapPost("/lancamentos", RegistrarCompraDoAtalhoAsync);
        atalho.MapGet("/resumo", ResumoDoWidgetAsync);
        // Chamados por um agendador de fora: a api pode estar dormindo e não tem relógio próprio.
        atalho.MapPost("/resumo-semanal", EnviarResumoSemanalAsync).AddEndpointFilter(ExigirDonoAsync);
        atalho.MapPost("/resumo-diario", EnviarResumoDiarioAsync).AddEndpointFilter(ExigirDonoAsync);
        atalho.MapPost("/banco", (SincronizarBanco sincronizar, CancellationToken cancelamento) =>
            SincronizarAsync(sincronizar, doAgendador: true, cancelamento)).AddEndpointFilter(ExigirDonoAsync);

        var protegidas = admin.MapGroup(string.Empty).AddEndpointFilter(ExigirUsuarioAsync);
        protegidas.MapGet("/conta/dados", ExportarAsync);
        protegidas.MapDelete("/conta", ApagarContaAsync);
        protegidas.MapGet("/atalho/tokens", ListarTokensAsync);
        protegidas.MapPost("/atalho/tokens", CriarTokenAsync);
        protegidas.MapDelete("/atalho/tokens/{id:int}", RevogarTokenAsync);
        protegidas.MapGet("/notificacoes", NotificacoesAsync);
        protegidas.MapPost("/notificacoes/ativar", AtivarNotificacoesAsync);
        protegidas.MapPut("/notificacoes/avisos", LigarAvisoAsync);
        protegidas.MapPost("/notificacoes/testar", async (NotificarAparelhos notificar, CancellationToken cancelamento) =>
            Results.Ok(new TesteDeAvisoJson(await notificar.TestarAsync(cancelamento))));
        protegidas.MapGet("/banco", async (SincronizarBanco sincronizar, CancellationToken cancelamento) =>
            Results.Ok(BancoDe(sincronizar.Ligada, await sincronizar.EstadoAsync(cancelamento))));
        protegidas.MapPost("/banco", (SincronizarBanco sincronizar, CancellationToken cancelamento) =>
            SincronizarAsync(sincronizar, doAgendador: false, cancelamento)).AddEndpointFilter(ExigirDonoAsync);
        // POST com corpo: o endereço do aparelho na URL iria parar nos logs de acesso.
        protegidas.MapPost("/notificacoes/desativar", DesativarNotificacoesAsync);
        protegidas.MapGet("/historico", HistoricoAsync);
        protegidas.MapPost("/extratos", AdicionarExtratoAsync)
            .WithMetadata(new RequestSizeLimitAttribute(RotasDaDemonstracao.TamanhoMaximoDoArquivo + 64 * 1024));
        protegidas.MapPost("/faturas", AdicionarFaturaAsync)
            .WithMetadata(new RequestSizeLimitAttribute(RotasDaDemonstracao.TamanhoMaximoDoArquivo + 64 * 1024));
        protegidas.MapPost("/faturas/aberta", RegistrarFaturaAbertaAsync);
        protegidas.MapPost("/posicao", AdicionarPosicaoAsync)
            .WithMetadata(new RequestSizeLimitAttribute(RotasDaDemonstracao.TamanhoMaximoDoArquivo + 64 * 1024));
        protegidas.MapDelete("/posicao", ApagarPosicaoAsync);
        protegidas.MapPut("/posicao/custos", InformarCustoAsync);
        // POST com corpo: descrição e valor na URL iriam parar nos logs de acesso.
        protegidas.MapPost("/transacoes/apagar", ApagarTransacaoAsync);
        protegidas.MapPut("/transacoes/categoria", MudarCategoriaAsync);
        protegidas.MapPut("/transacoes/oculta", OcultarAsync);
        protegidas.MapDelete("/meses/{mes}", ApagarMesAsync);
        protegidas.MapGet("/relatorio", RelatorioAsync);
        protegidas.MapPost("/fechamento", EnviarFechamentoAsync).AddEndpointFilter(ExigirDonoAsync);
        protegidas.MapPut("/categorias", CorrigirCategoriaAsync);
        protegidas.MapPut("/orcamentos", DefinirOrcamentoAsync);
        protegidas.MapPut("/recorrentes", DefinirRecorrenteAsync);
        // POST com corpo: a descrição na URL iria parar nos logs de acesso.
        protegidas.MapPost("/recorrentes/remover", RemoverRecorrenteAsync);

        protegidas.MapGet("/objetivos", ObjetivosAsync);
        protegidas.MapGet("/objetivos/vinculos", async (CuidarDosObjetivos objetivos, CancellationToken cancelamento) =>
            Results.Ok(await objetivos.VinculosAsync(cancelamento)));
        // POST com corpo: o endereço do link na URL iria parar nos logs de acesso.
        protegidas.MapPost("/objetivos/previa", PreviaDoLinkAsync);
        protegidas.MapPost("/objetivos", CriarObjetivoAsync);
        protegidas.MapPut("/objetivos/{id:int}", MudarObjetivoAsync);
        protegidas.MapPost("/objetivos/{id:int}/guardar", GuardarNoObjetivoAsync);
        protegidas.MapDelete("/objetivos/{id:int}", ApagarObjetivoAsync);

        // POST com corpo: metas e valores na URL iriam parar nos logs de acesso.
        var aporte = protegidas.MapGroup("/aporte");
        aporte.MapPost("/simular", async (PedidoDeAporte pedido, PlanejarAporte planejar, CancellationToken cancelamento) =>
            RespostaDoAporte(await planejar.SimularAsync(pedido, cancelamento)));
        aporte.MapPut("/configuracao", ConfigurarAporteAsync);
        aporte.MapGet("/planos", async (PlanejarAporte planejar, CancellationToken cancelamento) => Results.Ok(await planejar.PlanosAsync(cancelamento)));
        aporte.MapPost("/planos", async (PlanoParaGuardarJson pedido, PlanejarAporte planejar, CancellationToken cancelamento) =>
            await planejar.GuardarPlanoAsync(pedido.Pedido ?? new PedidoDeAporte(), pedido.Motivo, cancelamento) is var resultado and not ResultadoDoAporte.Simulado
                ? RespostaDoAporte(resultado)
                : Results.NoContent());
        aporte.MapDelete("/planos/{id:int}", async (int id, PlanejarAporte planejar, CancellationToken cancelamento) =>
            await planejar.ApagarPlanoAsync(id, cancelamento)
                ? Results.NoContent()
                : Results.Problem(title: "Plano não encontrado", statusCode: StatusCodes.Status404NotFound));

        var assistente = protegidas.MapGroup("/assistente");
        assistente.MapPost("/aporte", ExplicarAporteAsync);
        assistente.MapGet("/preferencias", async (IRepositorioDePreferencias preferencias, CancellationToken cancelamento) =>
            Results.Ok(await preferencias.ObterAsync(cancelamento)));
        assistente.MapPut("/preferencias", DefinirPreferenciasAsync);
        assistente.MapPost("/sugestoes/ao-importar", SugestoesAoImportarAsync);
        assistente.MapGet("/analise", AnaliseAsync);
        assistente.MapGet("/sugestoes", SugestoesAsync);
        assistente.MapGet("/sugestoes/meses", MesesSemCategoriaAsync);
        assistente.MapPost("/pergunta", PerguntaAsync);
    }

    private static async ValueTask<object?> ExigirCabecalhoAsync(EndpointFilterInvocationContext contexto, EndpointFilterDelegate proximo) =>
        contexto.HttpContext.Request.Headers.ContainsKey(CabecalhoDoAdmin)
            ? await proximo(contexto)
            : Results.Problem(title: "Requisição recusada", statusCode: StatusCodes.Status400BadRequest);

    private static async ValueTask<object?> ExigirUsuarioAsync(EndpointFilterInvocationContext contexto, EndpointFilterDelegate proximo) =>
        contexto.HttpContext.RequestServices.GetRequiredService<UsuarioAtual>().Definido
            ? await proximo(contexto)
            : NaoAutenticado();

    // O atalho não tem sessão: o 401 dele fala do token, com uma mensagem que a notificação do iPhone mostra.
    private static async ValueTask<object?> ExigirTokenDoAtalhoAsync(EndpointFilterInvocationContext contexto, EndpointFilterDelegate proximo) =>
        contexto.HttpContext.RequestServices.GetRequiredService<UsuarioAtual>().Definido
            ? await proximo(contexto)
            : ProblemaDoAtalho("Token do atalho recusado", "O token do atalho não vale mais: crie outro no painel e troque no atalho.", StatusCodes.Status401Unauthorized);

    private static IResult ProblemaDoAtalho(string titulo, string mensagem, int status, CompraDoAtalhoJson? recebido = null) =>
        Results.Problem(title: titulo, detail: mensagem, statusCode: status, extensions: new Dictionary<string, object?>
        {
            ["mensagem"] = mensagem,
            ["valor"] = recebido?.Valor,
            ["estabelecimento"] = recebido?.Estabelecimento,
            ["cartao"] = recebido?.Cartao,
        });

    private static async ValueTask<object?> ExigirDonoAsync(EndpointFilterInvocationContext contexto, EndpointFilterDelegate proximo) =>
        contexto.HttpContext.RequestServices.GetRequiredService<UsuarioAtual>().Dono
            ? await proximo(contexto)
            : Results.Problem(title: "Envio indisponível", detail: "Só a conta do dono pede este envio.", statusCode: StatusCodes.Status403Forbidden);

    private static IResult NaoAutenticado() =>
        Results.Problem(title: "Não autenticado", detail: "Entre com a sua conta do Google.", statusCode: StatusCodes.Status401Unauthorized);

    private static string Origem(HttpContext contexto) => contexto.Connection.RemoteIpAddress?.ToString() ?? "desconhecido";

    public static RateLimitPartition<string> LimiteDoLogin(HttpContext contexto, int porMinuto) =>
        RateLimitPartition.GetFixedWindowLimiter(Origem(contexto), _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = porMinuto,
            Window = TimeSpan.FromMinutes(1),
        });

    /// <summary>Com destino "salvar", a volta abre o painel pronto para guardar o que foi processado na demonstração.</summary>
    private static IResult EntrarComGoogle(AcessoComGoogle acesso, HttpContext contexto, string? destino)
    {
        var inicio = acesso.Iniciar();
        Gravar(contexto, CookieDoEstado, inicio.Estado, AcessoComGoogle.ValidadeDoEstado, SameSiteMode.Lax);
        if (destino == DestinoSalvar)
        {
            Gravar(contexto, CookieDoDestino, DestinoSalvar, AcessoComGoogle.ValidadeDoEstado, SameSiteMode.Lax);
        }
        else
        {
            Apagar(contexto, CookieDoDestino);
        }

        return Results.Redirect(inicio.Endereco);
    }

    /// <summary>
    /// Em produção o navegador vê /api/admin/google/retorno no domínio do site, então o redirecionamento relativo
    /// para /admin cai no front. O motivo de uma recusa nunca vai na URL.
    /// </summary>
    private static async Task<IResult> RetornoDoGoogleAsync(
        AcessoComGoogle acesso, IOptions<OpcoesDoGoogle> google, HttpContext contexto, string? code, string? state, CancellationToken cancelamento)
    {
        var site = google.Value.EnderecoDoSite.TrimEnd('/');
        var estado = contexto.Request.Cookies[CookieDoEstado];
        var destino = contexto.Request.Cookies[CookieDoDestino];
        Apagar(contexto, CookieDoEstado);
        Apagar(contexto, CookieDoDestino);
        if (await acesso.ConcluirAsync(code, state, estado, cancelamento) is not ResultadoDoLogin.Entrou entrou)
        {
            return Results.Redirect($"{site}/entrar?erro=1");
        }

        Gravar(contexto, CookieDaSessao, entrou.Sessao, AcessoComGoogle.ValidadeDaSessao);
        return Results.Redirect(destino == DestinoSalvar ? $"{site}/painel?salvar=1" : $"{site}/painel");
    }

    private static async Task<IResult> SessaoAsync(MinhaConta conta, UsuarioAtual atual, CancellationToken cancelamento) =>
        await conta.UsuarioAsync(cancelamento) is { } usuario ? Results.Ok(UsuarioJsonDe(usuario, atual.Dono)) : NaoAutenticado();

    private static UsuarioJson UsuarioJsonDe(Usuario usuario, bool dono) => new(usuario.Email, usuario.Nome, usuario.Foto, dono, usuario.Desde);

    private static IResult Sair(HttpContext contexto)
    {
        Apagar(contexto, CookieDaSessao);
        return Results.NoContent();
    }

    private static async Task<IResult> ExportarAsync(MinhaConta conta, UsuarioAtual atual, TimeProvider tempo, CancellationToken cancelamento) =>
        await conta.ExportarAsync(cancelamento) is { } dados
            ? Results.Json(
                new DadosDaContaJson(UsuarioJsonDe(dados.Usuario, atual.Dono), dados.Transacoes
                    .Select(t => new TransacaoExportadaJson(t.Data, t.Descricao, t.Valor, t.Tipo.ToString(), t.Categoria, t.Oculta, t.Banco.ToString())).ToList(), dados.Orcamentos,
                    dados.Recorrentes, dados.CategoriasAprendidas,
                    dados.Aparelhos.Select(a => new AparelhoExportadoJson(a.Aparelho.Endereco, a.CriadoEm)).ToList(),
                    Nomes(dados.AvisosDesligados),
                    dados.Objetivos.Select(o => ObjetivoJsonDe(o, tempo)).ToList(), dados.Preferencias,
                    dados.PosicaoNaB3 is { } p ? new PosicaoExportadaJson(p.Data, p.Ativos.Select(JsonDoResumo.De).ToList()) : null,
                    dados.Custos, dados.Aporte, dados.PlanosDeAporte),
                contentType: "application/json",
                statusCode: StatusCodes.Status200OK)
            : NaoAutenticado();

    private static async Task<IResult> ApagarContaAsync(MinhaConta conta, HttpContext contexto, CancellationToken cancelamento)
    {
        if (!await conta.ApagarAsync(cancelamento))
        {
            return NaoAutenticado();
        }

        Apagar(contexto, CookieDaSessao);
        return Results.NoContent();
    }

    private static void Gravar(HttpContext contexto, string nome, string valor, TimeSpan validade, SameSiteMode mesmoSite = SameSiteMode.Strict) =>
        contexto.Response.Cookies.Append(nome, valor, OpcoesDoCookie(contexto, validade, mesmoSite));

    private static void Apagar(HttpContext contexto, string nome) =>
        contexto.Response.Cookies.Delete(nome, OpcoesDoCookie(contexto, TimeSpan.Zero));

    /// <summary>
    /// HttpOnly: o JavaScript da página nunca lê o token. Em produção a Vercel repassa /api para cá,
    /// então a sessão é do próprio site e pode ser Strict. O estado do Google é Lax: ele precisa voltar
    /// na navegação que vem do Google. Path "/" porque o navegador vê /api/admin.
    /// </summary>
    private static CookieOptions OpcoesDoCookie(HttpContext contexto, TimeSpan validade, SameSiteMode mesmoSite = SameSiteMode.Strict) => new()
    {
        HttpOnly = true,
        Secure = contexto.Request.IsHttps,
        SameSite = mesmoSite,
        Path = "/",
        MaxAge = validade,
        IsEssential = true,
    };

    private static async Task<IResult> HistoricoAsync(
        ConsultarHistorico consultar, Categorizador categorizador, ConsultarRendimentos rendimentos, CancellationToken cancelamento)
    {
        var historico = await consultar.ExecutarAsync(cancelamento);
        return Results.Ok(new HistoricoJson(
            historico.Meses.Select(JsonDoResumo.De).ToList(),
            historico.Painel is null ? null : JsonDoResumo.De(historico.Painel),
            historico.Transacoes.Select(JsonDoResumo.De).ToList(),
            categorizador.Categorias,
            historico.Saldo is { } s ? new SaldoJson(s.Valor, s.Em, s.Informado, s.AntesDoHistorico) : null,
            historico.Faturas.Select(f => new FaturaJson(f.Vencimento, f.Total, f.Gasto, f.Paga, f.Compras.Select(JsonDoResumo.De).ToList(), f.Banco.ToString(),
                f.GastosPorCategoria.Select(GastoJson.De).ToList(), f.Aberta)).ToList(),
            GruposDeCategoria.Todos,
            historico.Orcamento.Select(OrcamentoJson.De).ToList(),
            historico.Recorrentes.Select(r => new RecorrenteJson(
                r.Descricao, r.Categoria, GruposDeCategoria.GrupoDe(r.Categoria), r.Valor, r.Dia, r.Situacao.ToString(), r.ValorNoMes,
                r.Origem == OrigemDaRecorrente.Sugerida)).ToList(),
            historico.Projecao is { } p
                ? new ProjecaoJson(p.Mes.Ano, p.Mes.Mes, p.DiasPassados, p.DiasNoMes, p.GastoAteAgora, p.GastoProjetado, p.RecorrentesPendentes, p.EntradasPrevistas, p.InvestidoNoMes, p.SobraProjetada, p.Livre, p.LivrePorDia, p.SaldoProjetado, p.GastoDosProximosDias)
                : null,
            JsonDoResumo.De(CarteiraDeInvestimentos.De(historico.Transacoes), await rendimentos.ExecutarAsync(historico.Transacoes, cancelamento)),
            JsonDoResumo.Retrospectivas(historico.Meses, historico.Transacoes),
            JsonDoResumo.Anomalias(historico.Transacoes))
        {
            Saldos = historico.Saldos.Select(b => new SaldoJson(b.Saldo.Valor, b.Saldo.Em, b.Saldo.Informado, b.Saldo.AntesDoHistorico, b.Banco.ToString())).ToList(),
            OrcamentoTotal = historico.OrcamentoTotal is { } total ? OrcamentoJson.De(total) : null,
            LimiteDoCartao = historico.LimiteDoCartao is { } limite ? OrcamentoJson.De(limite) : null,
        });
    }

    private static async Task<IResult> ResumoDoWidgetAsync(ConsultarHistorico consultar, CancellationToken cancelamento)
    {
        var historico = await consultar.ExecutarAsync(cancelamento);
        return Results.Ok(historico.Projecao is { } p
            ? new WidgetJson(p.Livre, p.LivrePorDia, p.PercentualDoLivreUsado, p.DiasQueFaltam, p.GastoAteAgora, p.GastoDeHoje, p.LimiteDeHoje, p.RestaHoje,
                historico.Ritmo?.UltimosSeteDias, historico.Ritmo?.ContraMesPassado)
            : new WidgetJson(null, null, null, null, null));
    }

    /// <summary>O e-mail é só do dono, mas o aviso no celular sai para toda conta que ativou.</summary>
    private static async Task<IResult> EnviarResumoSemanalAsync(
        EnviarResumoSemanal enviar, IRepositorioDeUsuarios usuarios, IServiceScopeFactory escopos, CancellationToken cancelamento)
    {
        await AvisarContasAsync(usuarios, escopos, avisos => avisos.SemanaAsync(cancelamento), cancelamento);
        return await enviar.ExecutarAsync(cancelamento) is ResultadoDoEnvio.Falha falha
            ? Results.Problem(title: "Resumo não enviado", detail: falha.Motivo, statusCode: StatusCodes.Status502BadGateway)
            : Results.NoContent();
    }

    private static async Task<IResult> EnviarResumoDiarioAsync(
        IRepositorioDeUsuarios usuarios, IServiceScopeFactory escopos, CancellationToken cancelamento)
    {
        await AvisarContasAsync(usuarios, escopos, avisos => avisos.DaHoraAsync(cancelamento), cancelamento);
        return Results.NoContent();
    }

    private static async Task AvisarContasAsync(
        IRepositorioDeUsuarios usuarios, IServiceScopeFactory escopos, Func<AvisosDaConta, Task> avisar, CancellationToken cancelamento)
    {
        foreach (var conta in await usuarios.ComAparelhosAsync(cancelamento))
        {
            // Um escopo por conta: cada uma só enxerga os próprios dados.
            await using var escopo = escopos.CreateAsyncScope();
            escopo.ServiceProvider.GetRequiredService<UsuarioAtual>().Definir(conta);
            await avisar(escopo.ServiceProvider.GetRequiredService<AvisosDaConta>());
        }
    }

    private static async Task<IResult> NotificacoesAsync(
        NotificarAparelhos notificar, IRepositorioDeAvisosDesligados desligados, SincronizarBanco sincronizar, CancellationToken cancelamento) =>
        Results.Ok(new NotificacoesJson(
            notificar.ChavePublica, await notificar.EnderecosAsync(cancelamento), Nomes(await desligados.ListarAsync(cancelamento)), sincronizar.Ligada));

    private static BancoJson BancoDe(bool ligada, EstadoDoBanco? e) =>
        new(ligada, e?.SucessoEm, e?.BancoLidoEm, e?.VenceEm, e?.Problema?.ToString(), e?.FaturaQueNaoFechou);

    /// <summary>Para o agendador, a falha não é erro dele: ela fica no painel, e o próximo passo do dia continua.</summary>
    private static async Task<IResult> SincronizarAsync(SincronizarBanco sincronizar, bool doAgendador, CancellationToken cancelamento)
    {
        var resultado = await sincronizar.ExecutarAsync(doAgendador, cancelamento);
        if (doAgendador)
        {
            return Results.NoContent();
        }

        return resultado switch
        {
            ResultadoDaSincronizacao.Feita feita => Results.Ok(new SincronizacaoJson(feita.Novas, MuitoRecente: false)),
            ResultadoDaSincronizacao.MuitoRecente => Results.Ok(new SincronizacaoJson(0, MuitoRecente: true)),
            ResultadoDaSincronizacao.Falhou { Motivo: var motivo } => Results.Problem(
                title: "Banco não atualizado",
                detail: motivo switch
                {
                    FalhaDoBanco.AutorizacaoVencida => "A autorização do banco venceu. Renove no Pluggy Passport.",
                    FalhaDoBanco.ChaveRecusada => "A chave do Pluggy não vale mais. Crie outra no Pluggy Passport e troque no servidor.",
                    _ => "O Pluggy não respondeu agora. Tente de novo mais tarde.",
                },
                statusCode: StatusCodes.Status502BadGateway),
            _ => Results.Problem(title: "Conexão com o banco desligada", statusCode: StatusCodes.Status404NotFound),
        };
    }

    private static List<string> Nomes(IEnumerable<TipoDeAviso> tipos) => tipos.Select(t => t.ToString()).ToList();

    private static async Task<IResult> LigarAvisoAsync(
        AvisoLigadoJson pedido, IRepositorioDeAvisosDesligados desligados, CancellationToken cancelamento)
    {
        if (!Enum.TryParse<TipoDeAviso>(pedido.Tipo, out var tipo) || tipo.ToString() != pedido.Tipo)
        {
            return Results.Problem(title: "Aviso desconhecido", statusCode: StatusCodes.Status400BadRequest);
        }

        await desligados.DefinirAsync(tipo, pedido.Ligado, cancelamento);
        return Results.NoContent();
    }

    private static async Task<IResult> AtivarNotificacoesAsync(AparelhoJson pedido, NotificarAparelhos notificar, CancellationToken cancelamento) =>
        await notificar.AtivarAsync(
            new Aparelho(pedido.Endereco ?? string.Empty, pedido.ChavePublica ?? string.Empty, pedido.Segredo ?? string.Empty), cancelamento)
            ? Results.NoContent()
            : Results.Problem(title: "Aparelho não aceito", detail: "Este navegador não pôde ser registrado para notificações.", statusCode: StatusCodes.Status400BadRequest);

    private static async Task<IResult> DesativarNotificacoesAsync(AparelhoJson pedido, NotificarAparelhos notificar, CancellationToken cancelamento)
    {
        await notificar.DesativarAsync(pedido.Endereco ?? string.Empty, cancelamento);
        return Results.NoContent();
    }

    private static async Task<IResult> RegistrarCompraDoAtalhoAsync(
        CompraDoAtalhoJson compra, RegistrarLancamentoRapido registrar, CancellationToken cancelamento)
    {
        return await registrar.ExecutarAsync(compra.Valor ?? string.Empty, compra.Estabelecimento ?? string.Empty, compra.Cartao, cancelamento) switch
        {
            ResultadoDoLancamentoRapido.Registrado { Transacao: var t } => Results.Ok(new CompraDoAtalhoRegistradaJson(
                Math.Abs(t.Valor), t.Descricao, compra.Cartao, t.Categoria, StatusCodes.Status200OK)),
            ResultadoDoLancamentoRapido.Invalido invalido => ProblemaDoAtalho("Compra inválida", invalido.Motivo, StatusCodes.Status400BadRequest, compra),
            _ => throw new InvalidOperationException(),
        };
    }

    private static async Task<IResult> ListarTokensAsync(TokensDoAtalho tokens, CancellationToken cancelamento) =>
        Results.Ok((await tokens.ListarAsync(cancelamento)).Select(t => new TokenJson(t.Id, t.Nome, t.CriadoEm, t.UsadoEm)).ToList());

    private static async Task<IResult> CriarTokenAsync(NovoTokenJson pedido, TokensDoAtalho tokens, CancellationToken cancelamento)
    {
        return await tokens.CriarAsync(pedido.Nome ?? string.Empty, cancelamento) is { } criado
            ? Results.Ok(new TokenCriadoJson(criado.Dados.Id, criado.Dados.Nome, criado.Dados.CriadoEm, criado.Token))
            : Results.Problem(
                title: "Já existe um token", detail: "Revogue o token atual para criar outro.", statusCode: StatusCodes.Status409Conflict);
    }

    private static async Task<IResult> RevogarTokenAsync(int id, TokensDoAtalho tokens, CancellationToken cancelamento) =>
        await tokens.RevogarAsync(id, cancelamento)
            ? Results.NoContent()
            : Results.Problem(title: "Token não encontrado", statusCode: StatusCodes.Status404NotFound);

    private static async Task<IResult> DefinirOrcamentoAsync(LimiteJson pedido, DefinirOrcamento definir, CancellationToken cancelamento) =>
        await definir.ExecutarAsync(pedido.Grupo ?? string.Empty, pedido.Limite, cancelamento) == ResultadoDoOrcamento.Definido
            ? Results.NoContent()
            : Results.Problem(title: "Limite inválido", detail: "Escolha um dos grupos e um valor positivo.", statusCode: StatusCodes.Status400BadRequest);

    private static async Task<IResult> DefinirRecorrenteAsync(RecorrenteDefinidaJson pedido, DefinirRecorrente definir, CancellationToken cancelamento) =>
        await definir.ExecutarAsync(
            new RecorrenteDefinida(pedido.Descricao ?? string.Empty, pedido.Ignorada ?? false, pedido.Valor, pedido.Dia), cancelamento) == ResultadoDoRecorrente.Definido
            ? Results.NoContent()
            : Results.Problem(title: "Recorrente inválido", detail: "Informe a descrição, um valor positivo e um dia de 1 a 31.", statusCode: StatusCodes.Status400BadRequest);

    private static async Task<IResult> RemoverRecorrenteAsync(DescricaoJson pedido, DefinirRecorrente definir, CancellationToken cancelamento) =>
        await definir.RemoverAsync(pedido.Descricao ?? string.Empty, cancelamento) == ResultadoDoRecorrente.Definido
            ? Results.NoContent()
            : Results.Problem(title: "Recorrente não encontrado", statusCode: StatusCodes.Status404NotFound);

    private static ObjetivoJson ObjetivoJsonDe(Objetivo o, TimeProvider tempo)
    {
        var andamento = o.Andamento(DateOnly.FromDateTime(tempo.GetLocalNow().Date));
        return new ObjetivoJson(o.Id, o.Nome, o.Meta, o.Guardado, o.Prazo, o.PorMes, o.Tipo.ToString(), o.Falta, o.Percentual, o.Realizado,
            andamento.PorMesNecessario, andamento.ChegaNoPrazo, andamento.Previsao, andamento.Vencido,
            o.Titulos, o.PercentualDaRendaFixa, o.Links);
    }

    private static Objetivo ObjetivoDe(ObjetivoPedidoJson pedido, int id = 0) => new(
        id, pedido.Nome ?? string.Empty, pedido.Meta, pedido.Guardado, pedido.Prazo, pedido.PorMes,
        Enum.TryParse<TipoDeObjetivo>(pedido.Tipo, out var tipo) ? tipo : TipoDeObjetivo.Outro)
    {
        Titulos = (pedido.Titulos ?? []).OfType<string>().ToList(),
        PercentualDaRendaFixa = pedido.PercentualDaRendaFixa,
        Links = (pedido.Links ?? []).OfType<LinkJson>().Select(l => new LinkDoObjetivo(l.Endereco ?? string.Empty, l.Nome, l.Foto)).ToList(),
    };

    private static async Task<IResult> ObjetivosAsync(CuidarDosObjetivos objetivos, TimeProvider tempo, CancellationToken cancelamento) =>
        Results.Ok((await objetivos.ListarAsync(cancelamento)).Select(o => ObjetivoJsonDe(o, tempo)).ToList());

    private static async Task<IResult> PreviaDoLinkAsync(LinkJson pedido, IPreviaDeLinks previas, CancellationToken cancelamento) =>
        CuidarDosObjetivos.EnderecoDe(pedido.Endereco) is { } endereco && await previas.BuscarAsync(endereco, cancelamento) is { } previa
            ? Results.Ok(new PreviaJson(previa.Titulo, previa.Imagem is { } imagem ? $"data:{previa.Tipo};base64,{Convert.ToBase64String(imagem)}" : null))
            : Results.Ok(new PreviaJson(null, null));

    private static async Task<IResult> CriarObjetivoAsync(ObjetivoPedidoJson pedido, CuidarDosObjetivos objetivos, CancellationToken cancelamento) =>
        RespostaDoObjetivo(await objetivos.CriarAsync(ObjetivoDe(pedido), cancelamento));

    private static async Task<IResult> MudarObjetivoAsync(int id, ObjetivoPedidoJson pedido, CuidarDosObjetivos objetivos, CancellationToken cancelamento) =>
        RespostaDoObjetivo(await objetivos.MudarAsync(ObjetivoDe(pedido, id), cancelamento));

    private static async Task<IResult> GuardarNoObjetivoAsync(int id, GuardarJson pedido, CuidarDosObjetivos objetivos, CancellationToken cancelamento) =>
        RespostaDoObjetivo(await objetivos.GuardarAsync(id, pedido.Valor, cancelamento));

    private static async Task<IResult> ApagarObjetivoAsync(int id, CuidarDosObjetivos objetivos, CancellationToken cancelamento) =>
        RespostaDoObjetivo(await objetivos.ApagarAsync(id, cancelamento));

    private static IResult RespostaDoObjetivo(ResultadoDoObjetivo resultado) => resultado switch
    {
        ResultadoDoObjetivo.Feito => Results.NoContent(),
        ResultadoDoObjetivo.NaoEncontrado => Results.Problem(title: "Objetivo não encontrado", statusCode: StatusCodes.Status404NotFound),
        ResultadoDoObjetivo.TituloEmUso => Results.Problem(
            title: "Investimento já vinculado", detail: "Um dos investimentos já está em outro objetivo.", statusCode: StatusCodes.Status409Conflict),
        ResultadoDoObjetivo.PassaDaRendaFixa => Results.Problem(
            title: "Passa de 100%", detail: "Somados, os objetivos ficariam com mais de 100% do que vai para a renda fixa.", statusCode: StatusCodes.Status409Conflict),
        _ => Results.Problem(
            title: "Objetivo inválido",
            detail: $"Informe um nome de até {CuidarDosObjetivos.TamanhoDoNome} letras, valores válidos e links que comecem com http. O guardado não fica abaixo de zero, e cabem até {CuidarDosObjetivos.Limite} objetivos.",
            statusCode: StatusCodes.Status400BadRequest),
    };

    private static async Task<IResult> DefinirPreferenciasAsync(PreferenciasPedidoJson pedido, IRepositorioDePreferencias preferencias, CancellationToken cancelamento)
    {
        var atuais = await preferencias.ObterAsync(cancelamento);
        await preferencias.DefinirAsync(
            new PreferenciasDaIa(pedido.SugerirAoImportar ?? atuais.SugerirAoImportar, pedido.ExplicarAporte ?? atuais.ExplicarAporte), cancelamento);
        return Results.NoContent();
    }

    private static async Task<IResult> ConfigurarAporteAsync(ConfiguracaoDoAporte pedido, PlanejarAporte planejar, CancellationToken cancelamento) =>
        await planejar.ConfigurarAsync(pedido, cancelamento) is { } motivo ? RespostaDoAporte(new ResultadoDoAporte.Invalido(motivo)) : Results.NoContent();

    private static IResult RespostaDoAporte(ResultadoDoAporte resultado) => resultado switch
    {
        ResultadoDoAporte.Simulado s => Results.Ok(new SimulacaoDoAporteJson(
            s.Divisao.Aporte, s.Percentual, s.Base?.Mes.ToString(), s.Base?.Entradas, s.Sugerido, s.Livre, s.DataDaPosicao, s.Divisao.TotalHoje, s.Divisao.Sobra,
            s.Divisao.Compras.Select(c => new CompraDoAporteJson(
                c.Ativo.Chave, c.Ativo.Nome, c.Ativo.Codigo, c.Ativo.Classe.ToString(), c.Ativo.Preco, c.Ativo.PrecoDaCotacao, c.Ativo.Valor,
                c.PercentualHoje, c.Meta, c.Quantidade, c.Compra, c.PercentualDepois, c.Travado)).ToList())),
        ResultadoDoAporte.Invalido i => Results.Problem(title: "Aporte inválido", detail: i.Motivo, statusCode: StatusCodes.Status400BadRequest),
        _ => Results.Problem(
            title: "Falta a posição da B3", detail: "Inclua o Excel de posição da Área do Investidor para planejar o aporte.", statusCode: StatusCodes.Status409Conflict),
    };

    private static async Task<IResult> ExplicarAporteAsync(PerguntaDoAporteJson pedido, ExplicarAporte explicar, CancellationToken cancelamento)
    {
        if (string.IsNullOrWhiteSpace(pedido.Pergunta))
        {
            return Results.Problem(title: "Pergunta vazia", statusCode: StatusCodes.Status400BadRequest);
        }

        return await explicar.ExecutarAsync(pedido.Pedido ?? new PedidoDeAporte(), pedido.Pergunta, Conversa(pedido.Anteriores), cancelamento) switch
        {
            ResultadoDaExplicacao.Explicado e => Results.Ok(new RespostaJson(e.Texto)),
            ResultadoDaExplicacao.SemPlano s => RespostaDoAporte(s.Motivo),
            _ => Results.Problem(
                title: "Explicações desligadas", detail: "Ligue as explicações da IA para perguntar sobre o plano.", statusCode: StatusCodes.Status403Forbidden),
        };
    }

    private static async Task<IResult> SugestoesAoImportarAsync(FecharMes fechar, SugerirAoImportar sugerir, CancellationToken cancelamento) =>
        Results.Ok(await sugerir.ExecutarAsync(await fechar.TransacoesAsync(cancelamento), cancelamento));

    private static async Task<IResult> CorrigirCategoriaAsync(CorrecaoJson correcao, CorrigirCategoria corrigir, CancellationToken cancelamento) =>
        await corrigir.ExecutarAsync(correcao.Descricao ?? string.Empty, correcao.Categoria ?? string.Empty, cancelamento) switch
        {
            ResultadoDaCorrecao.Corrigida => Results.NoContent(),
            ResultadoDaCorrecao.CategoriaInvalida => Results.Problem(
                title: "Categoria inválida", detail: "Escolha uma das categorias da lista.", statusCode: StatusCodes.Status400BadRequest),
            _ => Results.Problem(title: "Descrição vazia", statusCode: StatusCodes.Status400BadRequest),
        };

    /// <summary>Importa, anota a cobertura e fecha o mês, se ele ficou completo.</summary>
    private static async Task<IResult> AdicionarExtratoAsync(
        HttpRequest requisicao, ProcessarExtratoRecebido processar, UsuarioAtual usuario, bool? fechar, CancellationToken cancelamento)
    {
        var (arquivo, erro) = await RotasDaDemonstracao.LerArquivoAsync(requisicao, cancelamento);
        if (arquivo is null)
        {
            return erro!;
        }

        await using var conteudo = arquivo.Value.Conteudo.OpenReadStream();
        var resultado = await processar.ExecutarAsync(conteudo, arquivo.Value.Formato, cancelamento, fechar ?? true);
        return resultado.Importacao is ResultadoDaImportacao.Importado importado
            ? Results.Ok(new ImportacaoJson(
                importado.Novas, importado.Duplicadas, usuario.RecebeEmail ? TextoDoFechamento.De(resultado.Fechamento) : null))
            : RespostasHttp.De(new ResultadoDoResumo.NaoImportado(resultado.Importacao));
    }

    /// <summary>A senha vem no formulário, abre o PDF em memória e some com a requisição.</summary>
    private static async Task<IResult> AdicionarFaturaAsync(HttpRequest requisicao, ImportarFatura importar, CancellationToken cancelamento)
    {
        var (arquivo, erro) = await RotasDaDemonstracao.LerUploadAsync(requisicao, cancelamento);
        if (arquivo is null)
        {
            return erro!;
        }

        using var conteudo = new MemoryStream();
        await arquivo.CopyToAsync(conteudo, cancelamento);
        var senha = (await requisicao.ReadFormAsync(cancelamento))["senha"].ToString();
        return RespostasHttp.De(await importar.ExecutarAsync(conteudo.ToArray(), arquivo.FileName, senha, cancelamento));
    }

    private static async Task<IResult> AdicionarPosicaoAsync(HttpRequest requisicao, ImportarPosicao importar, CancellationToken cancelamento)
    {
        var (arquivo, erro) = await RotasDaDemonstracao.LerUploadAsync(requisicao, cancelamento);
        if (arquivo is null)
        {
            return erro!;
        }

        using var conteudo = new MemoryStream();
        await arquivo.CopyToAsync(conteudo, cancelamento);
        return RespostasHttp.De(await importar.ExecutarAsync(conteudo.ToArray(), arquivo.FileName, cancelamento));
    }

    private static async Task<IResult> ApagarPosicaoAsync(IRepositorioDePosicao posicao, CancellationToken cancelamento) =>
        await posicao.RemoverAsync(cancelamento)
            ? Results.NoContent()
            : Results.Problem(title: "Nada para apagar", detail: "Não há posição da B3 guardada.", statusCode: StatusCodes.Status404NotFound);

    private static async Task<IResult> InformarCustoAsync(CustoJson pedido, ConsultarRendimentos rendimentos, CancellationToken cancelamento) =>
        await rendimentos.InformarAsync(pedido.Chave, pedido.Valor, cancelamento)
            ? Results.NoContent()
            : Results.Problem(title: "Valor inválido", detail: "Informe um valor maior que zero para um ativo da sua posição.", statusCode: StatusCodes.Status400BadRequest);

    private static async Task<IResult> RegistrarFaturaAbertaAsync(
        FaturaAbertaJson pedido, RegistrarFaturaAberta registrar, CancellationToken cancelamento) =>
        RespostasHttp.De(await registrar.ExecutarAsync(
            (pedido.Compras ?? []).Select(c => new LinhaDaFatura(c.Data, c.Descricao ?? string.Empty, c.Valor)).ToList(), cancelamento));

    private static async Task<IResult> ApagarTransacaoAsync(
        TransacaoParaApagarJson transacao, ApagarDados apagar, CancellationToken cancelamento) =>
        RespostasHttp.De(await apagar.TransacaoAsync(transacao.Data, transacao.Valor, transacao.Descricao ?? string.Empty, cancelamento));

    private static async Task<IResult> MudarCategoriaAsync(CategoriaDaTransacaoJson pedido, AjustarTransacao ajustar, CancellationToken cancelamento) =>
        RespostasHttp.De(await ajustar.CategoriaAsync(pedido.Chave ?? string.Empty, pedido.Categoria, cancelamento));

    private static async Task<IResult> OcultarAsync(OcultaJson pedido, AjustarTransacao ajustar, CancellationToken cancelamento) =>
        RespostasHttp.De(await ajustar.OcultarAsync(pedido.Chave ?? string.Empty, pedido.Oculta, cancelamento));

    private static async Task<IResult> ApagarMesAsync(string mes, ApagarDados apagar, CancellationToken cancelamento) =>
        MesDeReferencia.TentarLer(mes) is { } pedido
            ? RespostasHttp.De(await apagar.MesAsync(pedido, cancelamento))
            : RespostasHttp.MesInvalido();

    private static async Task<IResult> RelatorioAsync(FecharMes fechar, string? mes, CancellationToken cancelamento)
    {
        if (LerMes(mes) is not (true, var pedido))
        {
            return RespostasHttp.MesInvalido();
        }

        return RespostasHttp.De(await fechar.GerarAsync(pedido, cancelamento));
    }

    private static async Task<IResult> EnviarFechamentoAsync(FecharMes fechar, string? mes, bool? forcar, CancellationToken cancelamento)
    {
        if (LerMes(mes) is not (true, var pedido))
        {
            return RespostasHttp.MesInvalido();
        }

        // Sem mês pedido, vale o mais recente do histórico.
        var alvo = pedido ?? (await fechar.MesesAsync(cancelamento)).LastOrDefault()?.Mes;
        return alvo is { } escolhido
            ? RespostasHttp.De(await fechar.EnviarAsync(escolhido, forcar ?? false, cancelamento))
            : RespostasHttp.De(new ResultadoDoFechamento.SemDados(default));
    }

    private static async Task<IResult> AnaliseAsync(FecharMes fechar, string? mes, CancellationToken cancelamento)
    {
        if (LerMes(mes) is not (true, var pedido))
        {
            return RespostasHttp.MesInvalido();
        }

        return await fechar.AnalisarAsync(pedido, cancelamento) is { } analise
            ? Results.Ok(new AnaliseJson(analise.Mes.Ano, analise.Mes.Mes, analise.Comentario,
                analise.Alertas.Select(a => new AlertaJson(a.Tipo.ToString(), a.Assunto, a.Valor, a.Referencia, a.Texto)).ToList()))
            : Results.NoContent();
    }

    /// <summary>Aceitar uma sugestão é o mesmo PUT /categorias de quando o admin corrige na mão.</summary>
    private static async Task<IResult> SugestoesAsync(string? mes, FecharMes fechar, SugerirCategorias sugerir, CancellationToken cancelamento)
    {
        var (valido, escolhido) = LerMes(mes);
        return valido
            ? Results.Ok(await sugerir.ExecutarAsync(await fechar.TransacoesAsync(cancelamento), escolhido, cancelamento))
            : Results.Problem(title: "Mês inválido", detail: "Use o formato AAAA-MM.", statusCode: StatusCodes.Status400BadRequest);
    }

    private static async Task<IResult> MesesSemCategoriaAsync(FecharMes fechar, SugerirCategorias sugerir, CancellationToken cancelamento) =>
        Results.Ok(sugerir.MesesSemCategoria(await fechar.TransacoesAsync(cancelamento)));

    private static async Task<IResult> PerguntaAsync(PerguntaJson pedido, ConsultarHistorico consultar, ResponderPergunta responder, CancellationToken cancelamento)
    {
        var resposta = await responder.ExecutarAsync(
            await consultar.ExecutarAsync(cancelamento), pedido.Pergunta ?? string.Empty, Conversa(pedido.Anteriores), cancelamento);
        return Results.Ok(new RespostaJson(resposta.Texto, resposta.Itens, resposta.Proximas));
    }

    private static List<MensagemDaConversa> Conversa(IReadOnlyList<MensagemDoChatJson?>? anteriores) => (anteriores ?? [])
        .Where(m => !string.IsNullOrWhiteSpace(m?.Texto))
        .Select(m => new MensagemDaConversa(m!.DaPessoa, m.Texto!))
        .ToList();

    private static (bool Valido, MesDeReferencia? Mes) LerMes(string? texto) =>
        texto is null ? (true, null) : MesDeReferencia.TentarLer(texto) is { } mes ? (true, mes) : (false, null);
}
