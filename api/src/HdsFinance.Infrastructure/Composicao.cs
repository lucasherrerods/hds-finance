using System.Security.Cryptography;
using HdsFinance.Application.Assistente;
using HdsFinance.Application.Categorias;
using HdsFinance.Application.Acesso;
using HdsFinance.Application.Extratos;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Relatorios;
using HdsFinance.Domain;
using HdsFinance.Infrastructure.Acesso;
using HdsFinance.Infrastructure.Assistente;
using HdsFinance.Infrastructure.Bancos;
using HdsFinance.Infrastructure.Cotacoes;
using HdsFinance.Infrastructure.Extratos;
using HdsFinance.Infrastructure.Indices;
using HdsFinance.Infrastructure.Links;
using HdsFinance.Infrastructure.Notificacoes;
using HdsFinance.Infrastructure.Relatorios;
using HdsFinance.Infrastructure.Repositorios;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace HdsFinance.Infrastructure;

/// <summary>Onde se escolhe qual adaptador entra em cada porta. Api e Cli montam tudo por aqui.</summary>
public static class Composicao
{
    public const string ConexaoDoBanco = "Banco";

    /// <summary>O UserSecretsId da Cli, para ela ler a conexão do banco e a chave do e-mail sem arquivo no repositório.</summary>
    public const string IdDosSegredos = "hds-finance-modo-pessoal";

    /// <summary>O que vale nos dois modos: leitores, regras de categoria e relatório.</summary>
    public static IServiceCollection AdicionarNucleo(this IServiceCollection services, IConfiguration configuracao)
    {
        services.AddSingleton<ILeitorDeExtrato, LeitorOfx>();
        services.AddSingleton<ILeitorDeExtrato, LeitorExtratoItauPdf>();
        // O CSV pode ser da conta do Inter, do Nubank, do Banco do Brasil ou do Santander: o cabeçalho diz qual.
        services.AddSingleton<ILeitorDeExtrato, LeitorCsvPorBanco>();
        services.AddSingleton(new ClassificadorDeTipo(configuracao.GetSection("TermosDeTransferenciaPropria").Get<string[]>()));
        services.AddSingleton(RegrasDaConfiguracao(configuracao));
        services.AddSingleton<TimeProvider, RelogioDeBrasilia>();
        services.AddSingleton<IGeradorDeRelatorio, RelatorioQuestPdf>();
        services.AddSingleton<GerarRelatorio>();

        services.Configure<OpcoesDeEmail>(configuracao.GetSection(OpcoesDeEmail.Secao));
        services.AddHttpClient<IEnvioDeEmail, EnvioDeEmailResend>(cliente =>
            cliente.BaseAddress = new Uri(configuracao[$"{OpcoesDeEmail.Secao}:Endereco"] ?? OpcoesDeEmail.EnderecoPadrao));
        return services;
    }

    /// <summary>
    /// Demonstração: o resumo monta o próprio repositório em memória, que some no fim da requisição,
    /// e usa só as regras da configuração. Mesmo com a área admin ligada, nada da demo chega ao banco.
    /// </summary>
    public static IServiceCollection AdicionarDemonstracao(this IServiceCollection services, IConfiguration configuracao)
    {
        var regras = RegrasDaConfiguracao(configuracao);
        services.AddScoped(provedor =>
        {
            var memoria = new RepositorioEmMemoria();
            var importar = new ImportarExtrato(
                provedor.GetServices<ILeitorDeExtrato>(), memoria, provedor.GetRequiredService<ClassificadorDeTipo>());
            return new ResumirExtrato(importar, memoria, regras);
        });
        return services;
    }

    /// <summary>As contas só ligam com a conexão do banco e o cliente do Google configurados.</summary>
    public static bool ContasConfiguradas(IConfiguration configuracao) =>
        !string.IsNullOrWhiteSpace(configuracao.GetConnectionString(ConexaoDoBanco))
        && (configuracao.GetSection(OpcoesDoGoogle.Secao).Get<OpcoesDoGoogle>()?.Configurado ?? false);

    /// <summary>
    /// Contas: login com o Google, histórico de cada um no Postgres e fechamento enviado para o e-mail da conta.
    /// Tudo o que é gravado ou lido passa pelo <see cref="UsuarioAtual"/> da requisição.
    /// </summary>
    public static IServiceCollection AdicionarAdmin(this IServiceCollection services, IConfiguration configuracao)
    {
        services.AddScoped<UsuarioAtual>();
        services.AddDbContext<BancoDoAdmin>(o => o.UseNpgsql(configuracao.GetConnectionString(ConexaoDoBanco)));
        services.AddScoped<IRepositorioDeUsuarios, UsuariosPostgres>();
        services.AddScoped<IRepositorioDeTransacoes, RepositorioPostgres>();
        services.AddScoped(provedor => new ImportarExtrato(
            provedor.GetServices<ILeitorDeExtrato>(),
            provedor.GetRequiredService<IRepositorioDeTransacoes>(),
            provedor.GetRequiredService<ClassificadorDeTipo>()));
        services.AddScoped<IRegistroDoAdmin, RegistroPostgres>();
        services.AddScoped<NotificadorEmail>();
        services.AddScoped<INotificador>(provedor => provedor.GetRequiredService<NotificadorEmail>());
        services.AddScoped<INotificadorSemanal>(provedor => provedor.GetRequiredService<NotificadorEmail>());
        services.AddScoped<EnviarResumoSemanal>();

        // Índices públicos do Banco Central, guardados em memória: nada de quem usa vai nessa consulta.
        services.AddSingleton<MemoriaDosIndices>();
        services.AddHttpClient<IFonteDeIndices, IndicesDoBancoCentral>(cliente =>
        {
            cliente.BaseAddress = new Uri(configuracao["Indices:Endereco"] ?? IndicesDoBancoCentral.EnderecoPadrao);
            cliente.Timeout = TimeSpan.FromSeconds(5);
        });
        services.AddScoped<FecharMes>();
        services.AddScoped<ProcessarExtratoRecebido>();
        services.AddSingleton<ILeitorDeFatura, LeitorDeFaturas>();
        services.AddScoped<ImportarFatura>();
        services.AddScoped<IRepositorioDeOrcamentos, OrcamentosPostgres>();
        services.AddScoped<DefinirOrcamento>();
        services.AddScoped<IRepositorioDeRecorrentes, RecorrentesPostgres>();
        services.AddScoped<DefinirRecorrente>();
        services.AddScoped<IRepositorioDeObjetivos, ObjetivosPostgres>();
        services.AddScoped<CuidarDosObjetivos>();
        services.AddSingleton<ILeitorDePosicao, LeitorPosicaoB3>();
        services.AddScoped<IRepositorioDePosicao, PosicaoPostgres>();
        services.AddScoped<ImportarPosicao>();
        services.AddScoped<ConsultarRendimentos>();
        services.AddScoped<ConsultarHistorico>();

        // Só os códigos vão para o serviço de cotações. Sem chave, valem os preços do arquivo da B3.
        services.Configure<OpcoesDeCotacoes>(configuracao.GetSection(OpcoesDeCotacoes.Secao));
        services.AddSingleton<MemoriaDasCotacoes>();
        // Sem os loggers: o endereço é da pessoa e não vai para o log.
        services.AddHttpClient<IPreviaDeLinks, PreviaDeLinks>(cliente =>
        {
            cliente.Timeout = TimeSpan.FromSeconds(8);
            cliente.DefaultRequestHeaders.UserAgent.ParseAdd("Mozilla/5.0 (compatible; LinkPreview/1.0)");
        }).ConfigurePrimaryHttpMessageHandler(RedePublica.Cliente).RemoveAllLoggers();
        services.AddHttpClient<IFonteDeCotacoes, CotacoesDaBrapi>(cliente =>
        {
            cliente.BaseAddress = new Uri(configuracao[$"{OpcoesDeCotacoes.Secao}:Endereco"] ?? OpcoesDeCotacoes.EnderecoPadrao);
            cliente.Timeout = TimeSpan.FromSeconds(8);
        }).RemoveAllLoggers();
        // Open Finance só para a conta do dono. Sem os loggers: o endereço leva os ids das contas dele.
        services.Configure<OpcoesDoPluggy>(configuracao.GetSection(OpcoesDoPluggy.Secao));
        services.AddHttpClient<IConexaoComBanco, ConexaoPluggy>(cliente =>
        {
            cliente.BaseAddress = new Uri(configuracao[$"{OpcoesDoPluggy.Secao}:Endereco"] ?? OpcoesDoPluggy.EnderecoPadrao);
            cliente.Timeout = TimeSpan.FromSeconds(20);
        }).ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { AllowAutoRedirect = false }).RemoveAllLoggers();
        services.AddScoped<IRepositorioDoBanco, SincronizacaoPostgres>();
        services.AddScoped<SincronizarBanco>();
        services.AddScoped<ConferirBanco>();
        services.AddScoped<IRepositorioDeAportes, AportesPostgres>();
        services.AddScoped<PlanejarAporte>();
        services.AddScoped<ApagarDados>();
        services.AddScoped<AjustarTransacao>();
        services.AddScoped<RegistrarLancamentoRapido>();
        services.AddScoped<RegistrarFaturaAberta>();
        services.AddScoped<IRepositorioDeTokens, TokensDoAtalhoPostgres>();
        services.AddScoped<TokensDoAtalho>();

        // As correções do admin entram na frente das regras; por isso o categorizador nasce a cada requisição.
        services.AddScoped<ICategoriasAprendidas, CategoriasAprendidasPostgres>();
        services.AddScoped(provedor => RegrasDaConfiguracao(configuracao).ComAprendidas(
            provedor.GetRequiredService<BancoDoAdmin>().CategoriasAprendidas.AsNoTracking()
                .Select(c => new CategoriaAprendida(c.Descricao, c.Categoria))
                .ToList()));
        services.AddScoped<CorrigirCategoria>();

        // Notificações no celular: sem chaves configuradas, o painel nem oferece.
        services.AddSingleton(new ConfiguracaoDoPush(ChavesDoPush.De(
            configuracao.GetSection(OpcoesDoPush.Secao).Get<OpcoesDoPush>())));
        // O endereço do aparelho é um segredo: não vai para o log, e um redirecionamento não leva o aviso para outro lugar.
        services.AddHttpClient<ICanalDePush, CanalWebPush>(cliente => cliente.Timeout = TimeSpan.FromSeconds(5))
            .ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { AllowAutoRedirect = false })
            .RemoveAllLoggers();
        services.AddScoped<IRepositorioDeAparelhos, AparelhosPostgres>();
        services.AddScoped<IRepositorioDeAvisosDesligados, AvisosDesligadosPostgres>();
        services.AddScoped<IRegistroDeAvisos, AvisosEnviadosPostgres>();
        services.AddScoped<NotificarAparelhos>();
        services.AddScoped<AvisosDaConta>();

        // IA e Telegram só no admin. Sem chave ou token, os adaptadores ficam mudos e o resto funciona igual.
        services.Configure<OpcoesDoAssistente>(configuracao.GetSection(OpcoesDoAssistente.Secao));
        services.AddHttpClient<IAssistente, AssistenteGemini>(cliente =>
        {
            cliente.BaseAddress = new Uri(configuracao[$"{OpcoesDoAssistente.Secao}:Endereco"] ?? OpcoesDoAssistente.EnderecoPadrao);
            // O limite de verdade é Assistente:SegundosDeEspera, aplicado em cada pedido.
            cliente.Timeout = TimeSpan.FromMinutes(3);
        });
        services.AddSingleton<MemoriaDoAssistente>();
        services.AddScoped<AnalisarMes>();
        services.AddScoped<SugerirCategorias>();
        services.AddScoped<IRepositorioDePreferencias, PreferenciasPostgres>();
        services.AddScoped<SugerirAoImportar>();
        services.AddScoped<ExplicarAporte>();
        services.AddScoped<ResponderPergunta>();
        services.AddScoped<ConversaDoBot>();

        services.Configure<OpcoesDoTelegram>(configuracao.GetSection(OpcoesDoTelegram.Secao));
        // O token vai na URL da Bot API: sem os loggers do HttpClient, ele nunca chega ao log.
        services.AddHttpClient<MensageiroTelegram>(cliente =>
        {
            cliente.BaseAddress = new Uri(configuracao[$"{OpcoesDoTelegram.Secao}:Endereco"] ?? OpcoesDoTelegram.EnderecoPadrao);
            cliente.Timeout = TimeSpan.FromSeconds(30);
        }).RemoveAllLoggers();
        services.AddScoped<IMensageiro>(provedor =>
            new MensageiroDoDono(provedor.GetRequiredService<MensageiroTelegram>(), provedor.GetRequiredService<UsuarioAtual>()));

        // Sem chave configurada, uma aleatória vale até a api reiniciar: quem entrou precisa entrar de novo depois disso.
        var chave = configuracao["Admin:ChaveDeAssinatura"] is { Length: > 0 } definida
            ? definida
            : Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
        services.AddSingleton<IAssinador>(new AssinadorHmac(chave));
        services.AddSingleton(new ConfiguracaoDoDono(configuracao["Admin:Email"]));
        services.Configure<OpcoesDoGoogle>(configuracao.GetSection(OpcoesDoGoogle.Secao));
        // O código e o token do Google não podem chegar ao log.
        services.AddHttpClient<IProvedorDeIdentidade, ProvedorGoogle>(cliente => cliente.Timeout = TimeSpan.FromSeconds(10)).RemoveAllLoggers();
        services.AddScoped<AcessoComGoogle>();
        services.AddScoped<MinhaConta>();
        return services;
    }

    /// <summary>As regras do appsettings, quando houver; senão, as padrão.</summary>
    private static Categorizador RegrasDaConfiguracao(IConfiguration configuracao) =>
        configuracao.GetSection("Categorias").Get<List<RegraDeCategoria>>() is { Count: > 0 } regras
            ? new Categorizador(regras)
            : Categorizador.Padrao;

    /// <summary>Aplica as migrações pendentes no Postgres. Nos testes, com SQLite em memória, cria o esquema direto.</summary>
    public static async Task PrepararBancoAsync(this IServiceProvider provedor, CancellationToken cancelamento = default)
    {
        await using var escopo = provedor.CreateAsyncScope();
        var banco = escopo.ServiceProvider.GetRequiredService<BancoDoAdmin>().Database;
        if (banco.IsNpgsql())
        {
            await banco.MigrateAsync(cancelamento);
        }
        else
        {
            await banco.EnsureCreatedAsync(cancelamento);
        }
    }
}
