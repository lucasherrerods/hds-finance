using System.Text;
using System.Text.Json;
using HdsFinance.Application.Admin;
using HdsFinance.Domain;

namespace HdsFinance.Application.Assistente;

public enum TipoDePergunta
{
    Nenhuma,
    Gasto,
    Resumo,
    Maiores,
    Conselho,
    Assinaturas,
}

/// <summary>Uma linha da lista que acompanha a resposta.</summary>
public sealed record ItemDaResposta(string Nome, string Categoria, decimal Valor);

/// <summary>Os itens vêm das contas do sistema, nunca da IA. Proximas são perguntas que ele sabe responder.</summary>
public sealed record RespostaDoAssistente(string Texto, IReadOnlyList<ItemDaResposta> Itens, IReadOnlyList<string> Proximas)
{
    public static implicit operator RespostaDoAssistente(string texto) => new(texto, [], []);

    /// <summary>Tudo num texto só, para o bot.</summary>
    public string EmTexto() => string.Join('\n', Itens.Select(i => $"{i.Nome}: {Formato.Moeda(i.Valor)}").Prepend(Texto));
}

/// <summary>Uma mensagem já trocada no chat, da pessoa ou do assistente. Vem da tela: a api não guarda a conversa.</summary>
public sealed record MensagemDaConversa(bool DaPessoa, string Texto);

/// <summary>O que a pergunta pede, já em termos do histórico.</summary>
public sealed record Interpretacao(TipoDePergunta Tipo, string? Nome, MesDeReferencia De, MesDeReferencia Ate);

/// <summary>
/// Responde perguntas em texto livre sobre o histórico. Primeiro a IA só traduz a pergunta numa consulta,
/// e o número sai das contas do próprio sistema. Pergunta aberta vira um conselho (<see cref="Conselho"/>).
/// Para a IA vão a conversa, a data de hoje, os nomes das categorias e, no conselho, totais: nunca transações.
/// </summary>
public sealed class ResponderPergunta(IAssistente assistente, MemoriaDoAssistente memoria, TimeProvider tempo)
{
    public const string SemIa = "O assistente de IA não está disponível agora. Tente /mes ou /categoria <nome>.";

    public const string NaoEntendi =
        "Não consegui entender a pergunta. Exemplos: \"quanto gastei com Vestuário em 2026?\", " +
        "\"resumo de outubro\", \"onde mais gastei nos últimos 3 meses?\", \"o que me recomenda para o próximo mês?\".";

    public const string Instrucoes =
        "Você traduz perguntas sobre finanças pessoais numa consulta. Responda só com JSON no formato " +
        "{\"tipo\":\"gasto|resumo|maiores|assinaturas|conselho|nenhuma\",\"nome\":\"categoria ou grupo, ou null\",\"de\":\"AAAA-MM\",\"ate\":\"AAAA-MM\"}. " +
        "gasto = quanto foi gasto numa categoria ou grupo; resumo = entradas e saídas de um mês (use de = ate); " +
        "maiores = onde mais se gastou no período; assinaturas = quais são ou quanto custam as assinaturas e serviços mensais; conselho = pede recomendação, plano, opinião ou explicação sobre os próprios gastos, " +
        "ou conta uma situação e quer ajuda; nenhuma = qualquer outra coisa, inclusive onde investir. " +
        "Se houver conversa anterior, use-a para completar a pergunta. " +
        "O nome precisa ser um da lista, escrito igual. Sem período na pergunta, use o mês mais recente do histórico.";

    private const string GrupoDasAssinaturas = "Serviços digitais";
    private const int TamanhoDaMensagem = 500;
    private const int MensagensAnteriores = 6;

    private static readonly string[] SobreAssinaturas = ["Onde mais gastei nos últimos 3 meses?", "Como posso gastar menos no próximo mês?"];
    private static readonly string[] SobreGastos = ["Quais são minhas assinaturas?", "O que você me recomenda para o próximo mês?"];

    public async Task<RespostaDoAssistente> ExecutarAsync(
        HistoricoConsultado historico, string pergunta, IReadOnlyList<MensagemDaConversa>? anteriores = null, CancellationToken cancelamento = default)
    {
        var meses = historico.Meses;
        if (meses.Count == 0)
        {
            return "Ainda não há extratos no histórico.";
        }

        if (string.IsNullOrWhiteSpace(pergunta))
        {
            return NaoEntendi;
        }

        var hoje = DateOnly.FromDateTime(tempo.GetLocalNow().Date);
        var conversa = Conversa(pergunta, anteriores ?? []);
        var pedido = new StringBuilder()
            .AppendLine($"Hoje: {hoje:yyyy-MM-dd}")
            .AppendLine($"Histórico de {meses[0].Mes} a {meses[^1].Mes}")
            .Append("Grupos e categorias: ")
            .AppendJoin(" | ", GruposDeCategoria.Todos.SelectMany(g => g.Categorias.Prepend(g.Nome)).Distinct())
            .AppendLine()
            .Append(conversa)
            .ToString();

        // Com conversa, o pedido quase nunca se repete: guardar só ocuparia a memória com o que a pessoa escreveu.
        var resposta = anteriores is { Count: > 0 }
            ? await assistente.GerarAsync(Instrucoes, pedido, true, cancelamento)
            : await memoria.ObterAsync(assistente, Instrucoes, pedido, true, cancelamento);
        if (resposta is null)
        {
            return SemIa;
        }

        if (Interpretar(resposta, meses[^1].Mes) is not { } interpretacao)
        {
            return NaoEntendi;
        }

        if (interpretacao.Tipo == TipoDePergunta.Assinaturas)
        {
            return Assinaturas(historico.Recorrentes);
        }

        if (interpretacao.Tipo != TipoDePergunta.Conselho)
        {
            return new RespostaDoAssistente(Responder(meses, interpretacao), [], interpretacao.Tipo == TipoDePergunta.Nenhuma ? [] : SobreGastos);
        }

        var pedidoDoConselho = Conselho.Pedido(historico, $"Hoje: {hoje:yyyy-MM-dd}\n{conversa}");
        var conselho = await assistente.GerarAsync(Conselho.Instrucoes, pedidoDoConselho, true, cancelamento);
        return Conselho.Montar(conselho, pedidoDoConselho, conversa, meses);
    }

    /// <summary>
    /// As confirmadas do grupo de serviços digitais, da mais cara para a mais barata. O que só parece assinatura
    /// aparece quando não há nenhuma confirmada, e a frase diz isso.
    /// </summary>
    public static RespostaDoAssistente Assinaturas(IReadOnlyList<Recorrente> recorrentes)
    {
        var assinaturas = recorrentes.Where(r => GruposDeCategoria.GrupoDe(r.Categoria) == GrupoDasAssinaturas).ToList();
        var confirmadas = assinaturas.Where(r => r.Origem == OrigemDaRecorrente.Confirmada).ToList();
        var sugeridas = assinaturas.Count - confirmadas.Count;
        var mostradas = confirmadas.Count > 0 ? confirmadas : assinaturas;
        if (mostradas.Count == 0)
        {
            return new RespostaDoAssistente(
                "Não achei assinaturas no seu histórico. Elas aparecem quando a mesma cobrança se repete por alguns meses, ou quando você adiciona nos recorrentes.",
                [], SobreAssinaturas);
        }

        var itens = mostradas
            .Select(r => new ItemDaResposta(r.Descricao, r.Categoria, r.ValorNoMes ?? r.Valor))
            .OrderByDescending(i => i.Valor)
            .ToList();
        var total = itens.Sum(i => i.Valor);
        var quantas = itens.Count == 1 ? "1 assinatura" : $"{itens.Count} assinaturas";
        var texto = confirmadas.Count > 0
            ? $"Você tem {quantas}: {Formato.Moeda(total)} por mês, {Formato.Moeda(total * 12)} em um ano."
            : $"Parece que você tem {quantas}: {Formato.Moeda(total)} por mês, {Formato.Moeda(total * 12)} em um ano. Confirme nos recorrentes da Visão geral.";
        if (confirmadas.Count > 0 && sugeridas > 0)
        {
            texto += sugeridas == 1 ? " Mais 1 cobrança parece assinatura e espera a sua confirmação." : $" Mais {sugeridas} cobranças parecem assinatura e esperam a sua confirmação.";
        }

        return new RespostaDoAssistente(texto, itens, SobreAssinaturas);
    }

    /// <summary>As últimas mensagens e a pergunta, uma por linha e com tamanho limitado.</summary>
    internal static string Conversa(string pergunta, IReadOnlyList<MensagemDaConversa> anteriores)
    {
        var texto = new StringBuilder();
        foreach (var mensagem in anteriores.TakeLast(MensagensAnteriores))
        {
            texto.AppendLine($"{(mensagem.DaPessoa ? "Pessoa" : "Assistente")}: {Curta(mensagem.Texto)}");
        }

        return texto.Append("Pergunta: ").Append(Curta(pergunta)).ToString();
    }

    private static string Curta(string texto)
    {
        var linha = texto.ReplaceLineEndings(" ").Trim();
        return linha[..Math.Min(linha.Length, TamanhoDaMensagem)];
    }

    /// <summary>A resposta da IA, conferida: tipo conhecido, nome que existe e meses válidos.</summary>
    public static Interpretacao? Interpretar(string resposta, MesDeReferencia ultimo)
    {
        try
        {
            using var json = JsonDocument.Parse(resposta);
            var raiz = json.RootElement;
            if (raiz.ValueKind != JsonValueKind.Object)
            {
                return null;
            }

            var tipo = raiz.Texto("tipo") switch
            {
                "gasto" => TipoDePergunta.Gasto,
                "resumo" => TipoDePergunta.Resumo,
                "maiores" => TipoDePergunta.Maiores,
                "conselho" => TipoDePergunta.Conselho,
                "assinaturas" => TipoDePergunta.Assinaturas,
                _ => TipoDePergunta.Nenhuma,
            };
            var ate = MesDeReferencia.TentarLer(raiz.Texto("ate")) ?? ultimo;
            var de = MesDeReferencia.TentarLer(raiz.Texto("de")) ?? ate;
            if (ate.AntesDe(de))
            {
                (de, ate) = (ate, de);
            }

            var nome = ConsultaDeGastos.NomeConhecido(raiz.Texto("nome"));
            return tipo == TipoDePergunta.Gasto && nome is null ? null : new Interpretacao(tipo, nome, de, ate);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    public static string Responder(IReadOnlyList<ResumoMensal> meses, Interpretacao pergunta)
    {
        var periodo = pergunta.De == pergunta.Ate ? Formato.Mes(pergunta.De) : $"{Formato.Mes(pergunta.De)} a {Formato.Mes(pergunta.Ate)}";
        var doPeriodo = meses.Where(m => !m.Mes.AntesDe(pergunta.De) && !pergunta.Ate.AntesDe(m.Mes)).ToList();
        if (pergunta.Tipo != TipoDePergunta.Nenhuma && doPeriodo.Count == 0)
        {
            return $"Não há extratos de {periodo} no histórico.";
        }

        switch (pergunta.Tipo)
        {
            case TipoDePergunta.Gasto:
                return $"{pergunta.Nome}: {Formato.Moeda(ConsultaDeGastos.NoPeriodo(meses, pergunta.Nome!, pergunta.De, pergunta.Ate))} em {periodo}.";
            case TipoDePergunta.Resumo:
                var mes = doPeriodo[^1];
                return $"{Formato.Mes(mes.Mes)}: entrou {Formato.Moeda(mes.Entradas)}, saiu {Formato.Moeda(mes.Saidas)}, " +
                    $"sobrou {Formato.Moeda(mes.Resultado)}.";
            case TipoDePergunta.Maiores:
                var maiores = doPeriodo.SelectMany(m => m.GastosPorCategoria)
                    .GroupBy(g => g.Categoria)
                    .Select(g => (Categoria: g.Key, Valor: g.Sum(x => x.Valor)))
                    .OrderByDescending(g => g.Valor)
                    .Take(5)
                    .Select((g, i) => $"{i + 1}. {g.Categoria}: {Formato.Moeda(g.Valor)}");
                return $"Onde mais saiu dinheiro em {periodo}:\n{string.Join('\n', maiores)}";
            default:
                return NaoEntendi;
        }
    }
}
