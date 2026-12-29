using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

/// <summary>Porta: o preço de agora de cada código da bolsa. O que a fonte não souber fica de fora, e ela nunca lança.</summary>
public interface IFonteDeCotacoes
{
    Task<IReadOnlyDictionary<string, decimal>> ConsultarAsync(IReadOnlyCollection<string> codigos, CancellationToken cancelamento = default);
}

/// <summary>Quanto das entradas investir e as metas da bolsa. Sem metas, valem as porcentagens de hoje.</summary>
public sealed record ConfiguracaoDoAporte(decimal Percentual = BaseDoAporte.PercentualPadrao, IReadOnlyDictionary<string, decimal>? Metas = null);

/// <summary>Uma compra do plano. Quantidade e preço só existem na bolsa.</summary>
public sealed record ItemDoPlano(string Nome, string? Codigo, decimal Valor, decimal Quantidade = 0m, decimal? Preco = null);

/// <summary>O que a pessoa decidiu num mês, e por quê.</summary>
public sealed record PlanoDeAporte(int Id, DateOnly Data, decimal Aporte, string Motivo, IReadOnlyList<ItemDoPlano> Itens);

/// <summary>PrecosDeHoje traz só os códigos que ainda têm preço.</summary>
public sealed record PlanosAcompanhados(IReadOnlyList<PlanoDeAporte> Planos, IReadOnlyDictionary<string, decimal> PrecosDeHoje);

/// <summary>Porta: a configuração e os planos da conta.</summary>
public interface IRepositorioDeAportes
{
    Task<ConfiguracaoDoAporte> ConfiguracaoAsync(CancellationToken cancelamento = default);

    Task ConfigurarAsync(ConfiguracaoDoAporte configuracao, CancellationToken cancelamento = default);

    /// <summary>Do mais novo para o mais antigo.</summary>
    Task<IReadOnlyList<PlanoDeAporte>> PlanosAsync(CancellationToken cancelamento = default);

    Task GuardarPlanoAsync(PlanoDeAporte plano, CancellationToken cancelamento = default);

    Task<bool> ApagarPlanoAsync(int id, CancellationToken cancelamento = default);
}

/// <summary>
/// O que a pessoa mexeu na tela; o que vier nulo usa o salvo ou o sugerido.
/// Travados são as compras escolhidas à mão (cotas, ou reais na renda fixa), e Precos, as cotações corrigidas.
/// </summary>
public sealed record PedidoDeAporte(
    decimal? Aporte = null,
    decimal? Percentual = null,
    IReadOnlyDictionary<string, decimal>? Metas = null,
    IReadOnlyDictionary<string, decimal>? Travados = null,
    IReadOnlyDictionary<string, decimal>? Precos = null);

public abstract record ResultadoDoAporte
{
    /// <summary>Livre é o que o mês ainda deixa gastar, quando há projeção.</summary>
    public sealed record Simulado(
        DivisaoDoAporte Divisao, decimal Percentual, BaseDoAporte? Base, decimal? Sugerido, decimal? Livre, DateOnly DataDaPosicao, decimal? RendaFixaPorMes)
        : ResultadoDoAporte;

    public sealed record SemPosicao : ResultadoDoAporte;

    public sealed record Invalido(string Motivo) : ResultadoDoAporte;
}

/// <summary>
/// O planejador do aporte: sugere o valor pelas entradas, reparte pelas metas da pessoa e guarda o que ela decidiu.
/// Nada é comprado, e nenhum ativo é escolhido por ela.
/// </summary>
public sealed class PlanejarAporte(
    ConsultarHistorico historico, IRepositorioDePosicao posicoes, IRepositorioDeAportes aportes, IFonteDeCotacoes cotacoes, TimeProvider tempo)
{
    public const int LimiteDePlanos = 120;
    public const int TamanhoDoMotivo = 500;
    private const decimal MaiorValor = 1_000_000_000m;
    private const string ValoresInvalidos = "Confira os valores: porcentagem de 1 a 100, e aporte, preços e quantidades positivos, com cotas inteiras.";
    private const string MetasDemais = "As metas da bolsa passam de 100%.";

    public async Task<ResultadoDoAporte> SimularAsync(PedidoDeAporte pedido, CancellationToken cancelamento = default)
    {
        if (Problema(pedido) is { } motivo)
        {
            return new ResultadoDoAporte.Invalido(motivo);
        }

        if (await posicoes.ObterAsync(cancelamento) is not { } posicao)
        {
            return new ResultadoDoAporte.SemPosicao();
        }

        var consultado = await historico.ExecutarAsync(cancelamento);
        var configuracao = await aportes.ConfiguracaoAsync(cancelamento);
        var precos = new Dictionary<string, decimal>(await cotacoes.ConsultarAsync(Codigos(posicao), cancelamento));
        foreach (var (codigo, preco) in pedido.Precos ?? new Dictionary<string, decimal>())
        {
            precos[codigo] = preco;
        }

        var ativos = AtivoParaAporte.De(Carteira(posicao, consultado), precos);
        var travados = pedido.Travados ?? new Dictionary<string, decimal>();
        if (ativos.Any(a => !a.EhRendaFixa && travados.TryGetValue(a.Chave, out var cotas) && cotas != Math.Floor(cotas)))
        {
            return new ResultadoDoAporte.Invalido(ValoresInvalidos);
        }

        var percentual = pedido.Percentual ?? configuracao.Percentual;
        var partida = BaseDoAporte.De(consultado.Meses);
        var sugerido = partida?.Sugerido(percentual);
        var metas = pedido.Metas ?? configuracao.Metas ?? DivisaoDoAporte.MetasDeHoje(ativos);
        return new ResultadoDoAporte.Simulado(
            DivisaoDoAporte.Dividir(ativos, metas, pedido.Aporte ?? sugerido ?? 0m, travados),
            percentual, partida, sugerido, consultado.Projecao?.Livre, posicao.Data, RendaFixaPorMes(ativos, metas, sugerido));
    }

    /// <summary>Quanto do aporte sugerido vai para a renda fixa pelas metas; é a base do "por mês" dos objetivos. Não consulta cotação.</summary>
    public async Task<decimal?> RendaFixaPorMesAsync(CancellationToken cancelamento = default)
    {
        if (await posicoes.ObterAsync(cancelamento) is not { } posicao)
        {
            return null;
        }

        var consultado = await historico.ExecutarAsync(cancelamento);
        var configuracao = await aportes.ConfiguracaoAsync(cancelamento);
        var ativos = AtivoParaAporte.De(Carteira(posicao, consultado), new Dictionary<string, decimal>());
        return RendaFixaPorMes(ativos, configuracao.Metas ?? DivisaoDoAporte.MetasDeHoje(ativos), BaseDoAporte.De(consultado.Meses)?.Sugerido(configuracao.Percentual));
    }

    /// <summary>Nulo quando deu certo; senão, o motivo.</summary>
    public async Task<string?> ConfigurarAsync(ConfiguracaoDoAporte configuracao, CancellationToken cancelamento = default)
    {
        if (Problema(new PedidoDeAporte(Percentual: configuracao.Percentual, Metas: configuracao.Metas)) is { } motivo)
        {
            return motivo;
        }

        await aportes.ConfigurarAsync(configuracao, cancelamento);
        return null;
    }

    /// <summary>Guarda as compras do jeito que a api as calculou, não o que a tela disser.</summary>
    public async Task<ResultadoDoAporte> GuardarPlanoAsync(PedidoDeAporte pedido, string? motivo, CancellationToken cancelamento = default)
    {
        var texto = (motivo ?? string.Empty).Trim();
        if (texto.Length > TamanhoDoMotivo)
        {
            return new ResultadoDoAporte.Invalido($"O motivo tem até {TamanhoDoMotivo} letras.");
        }

        var resultado = await SimularAsync(pedido, cancelamento);
        if (resultado is not ResultadoDoAporte.Simulado { Divisao: var divisao })
        {
            return resultado;
        }

        var itens = divisao.Compras.Where(c => c.Compra > 0)
            .Select(c => new ItemDoPlano(c.Ativo.Nome, c.Ativo.Codigo, c.Compra, c.Quantidade, c.Ativo.Preco)).ToList();
        if (itens.Count == 0 || divisao.Sobra < 0)
        {
            return new ResultadoDoAporte.Invalido(itens.Count == 0 ? "O plano não tem nenhuma compra." : "As compras passam do valor do aporte.");
        }

        if ((await aportes.PlanosAsync(cancelamento)).Count >= LimiteDePlanos)
        {
            return new ResultadoDoAporte.Invalido($"Cabem até {LimiteDePlanos} planos. Apague um antigo para guardar este.");
        }

        await aportes.GuardarPlanoAsync(new PlanoDeAporte(0, DateOnly.FromDateTime(tempo.GetLocalNow().DateTime), divisao.Aporte, texto, itens), cancelamento);
        return resultado;
    }

    /// <summary>Os planos com o preço de hoje de cada código, para comparar com o do dia da decisão.</summary>
    public async Task<PlanosAcompanhados> PlanosAsync(CancellationToken cancelamento = default)
    {
        var planos = await aportes.PlanosAsync(cancelamento);
        if (planos.Count == 0)
        {
            return new PlanosAcompanhados([], new Dictionary<string, decimal>());
        }

        var posicao = await posicoes.ObterAsync(cancelamento);
        var precos = new Dictionary<string, decimal>();
        foreach (var ativo in (posicao?.Ativos ?? []).Where(a => a.Codigo is not null && a.Quantidade > 0))
        {
            precos[ativo.Codigo!] = Math.Round(ativo.Valor / ativo.Quantidade, 2);
        }

        var codigos = planos.SelectMany(p => p.Itens).Select(i => i.Codigo).OfType<string>().Distinct().ToList();
        foreach (var (codigo, preco) in await cotacoes.ConsultarAsync(codigos, cancelamento))
        {
            precos[codigo] = preco;
        }

        return new PlanosAcompanhados(planos, precos.Where(p => codigos.Contains(p.Key)).ToDictionary());
    }

    public Task<bool> ApagarPlanoAsync(int id, CancellationToken cancelamento = default) => aportes.ApagarPlanoAsync(id, cancelamento);

    private static ValorDaCarteira Carteira(PosicaoNaB3 posicao, HistoricoConsultado consultado) =>
        ValorDaCarteira.Juntar(posicao, CarteiraDeInvestimentos.De(consultado.Transacoes));

    private static List<string> Codigos(PosicaoNaB3 posicao) =>
        posicao.Ativos.Where(a => a.Classe == ClasseDeInvestimento.RendaVariavel).Select(a => a.Codigo).OfType<string>().Distinct().ToList();

    private static decimal? RendaFixaPorMes(IReadOnlyList<AtivoParaAporte> ativos, IReadOnlyDictionary<string, decimal> metas, decimal? sugerido) =>
        sugerido is { } valor ? Math.Round(valor * DivisaoDoAporte.MetaDaRendaFixa(ativos, metas) / 100m, 2) : null;

    private static string? Problema(PedidoDeAporte p)
    {
        static bool Todos(IReadOnlyDictionary<string, decimal>? valores, decimal de, decimal ate) => valores?.Values.All(v => v >= de && v <= ate) ?? true;

        return p.Aporte is < 0 or > MaiorValor || p.Percentual is < 1 or > 100
            || !Todos(p.Metas, 0m, 100m) || !Todos(p.Travados, 0m, MaiorValor) || !Todos(p.Precos, 0.01m, MaiorValor) ? ValoresInvalidos
            : p.Metas?.Values.Sum() > 100m ? MetasDemais
            : null;
    }
}
