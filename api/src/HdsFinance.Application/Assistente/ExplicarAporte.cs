using System.Globalization;
using System.Text;
using System.Text.Json;
using HdsFinance.Application.Admin;
using HdsFinance.Domain;

namespace HdsFinance.Application.Assistente;

public abstract record ResultadoDaExplicacao
{
    public sealed record Explicado(string Texto) : ResultadoDaExplicacao;

    /// <summary>A pessoa ainda não aceitou mandar os códigos e as porcentagens para a IA.</summary>
    public sealed record Desligado : ResultadoDaExplicacao;

    public sealed record SemPlano(ResultadoDoAporte Motivo) : ResultadoDaExplicacao;
}

/// <summary>
/// Explica o plano de aporte que está na tela. Para a IA vão só os códigos e porcentagens, nunca valores em reais nem quantidades,
/// e só para quem ligou: a trava fica aqui, e não na tela. Os cenários são calculados na api, e a IA só os conta em palavras.
/// </summary>
public sealed class ExplicarAporte(IRepositorioDePreferencias preferencias, PlanejarAporte planejar, IAssistente assistente)
{
    public const string SemIa = "O assistente de IA não está disponível agora. Tente de novo em instantes.";
    public const string SemExplicacao = "Não consegui explicar com os números deste plano. Tente perguntar de outro jeito.";

    public const string Instrucoes =
        "Você explica, em português do Brasil e em linguagem simples, um plano de aporte que a própria pessoa montou. Você não é consultor de investimentos. " +
        "Explique por que cada parte ficou assim (a conta dá mais a quem está mais longe da meta que a pessoa definiu) e o que acontece na carteira em cada cenário. " +
        "Nunca diga o que comprar, vender ou manter, nunca diga qual meta usar, e não preveja preço, juro nem rendimento. " +
        "Se a pessoa pedir uma recomendação, diga que a decisão é dela e mostre as consequências das opções que estão nos dados. " +
        "Se ela disser um motivo, comente o que ele implica para a concentração e o risco, sem aprovar nem reprovar. " +
        "Use só as porcentagens dos dados, escritas igual; não calcule outras e não cite valores em reais. " +
        "Se o cenário pedido não estiver nos dados, use o mais próximo e diga qual é. " +
        "Responda só com JSON no formato {\"texto\":\"...\"}, com no máximo 6 frases curtas, sem markdown.";

    private static readonly int[] Quedas = [10, 20, 30, 50];
    private static readonly CultureInfo Brasil = CultureInfo.GetCultureInfo("pt-BR");

    public async Task<ResultadoDaExplicacao> ExecutarAsync(
        PedidoDeAporte pedido, string pergunta, IReadOnlyList<MensagemDaConversa>? anteriores = null, CancellationToken cancelamento = default)
    {
        if (!(await preferencias.ObterAsync(cancelamento)).ExplicarAporte)
        {
            return new ResultadoDaExplicacao.Desligado();
        }

        var resultado = await planejar.SimularAsync(pedido, cancelamento);
        if (resultado is not ResultadoDoAporte.Simulado { Divisao: var divisao })
        {
            return new ResultadoDaExplicacao.SemPlano(resultado);
        }

        var dados = Dados(divisao);
        var conversa = ResponderPergunta.Conversa(pergunta, anteriores ?? []);
        var resposta = await assistente.GerarAsync(Instrucoes, dados + conversa, true, cancelamento);
        return new ResultadoDaExplicacao.Explicado(resposta is null ? SemIa : Conferir(resposta, dados, conversa));
    }

    /// <summary>Só códigos e porcentagens. Ativo sem código vira "outro ativo da bolsa".</summary>
    public static string Dados(DivisaoDoAporte divisao)
    {
        var texto = new StringBuilder("Plano (hoje | meta da pessoa | parte do aporte | depois do aporte):\n");
        foreach (var c in divisao.Compras)
        {
            texto.AppendLine($"- {Nome(c.Ativo)}: {P(c.PercentualHoje)} | {P(c.Meta)} | {P(Parte(c.Compra, divisao.Aporte))} | {P(c.PercentualDepois)}{(c.Travado ? " (escolhido à mão)" : string.Empty)}");
        }

        var depois = divisao.TotalHoje + divisao.Compras.Sum(c => c.Compra);
        var bolsa = divisao.Compras.Where(c => !c.Ativo.EhRendaFixa).ToList();
        var bolsaDepois = bolsa.Sum(c => c.Ativo.Valor + c.Compra);
        texto.AppendLine($"O aporte equivale a {P(Parte(divisao.Aporte, divisao.TotalHoje))} da carteira de hoje. Depois dele, a bolsa fica com {P(Parte(bolsaDepois, depois))}.");
        foreach (var queda in Quedas)
        {
            texto.AppendLine($"Se toda a bolsa cair {queda}%: a carteira inteira cai {P(Parte(bolsaDepois * queda / 100m, depois))}.");
        }

        var comTudo = divisao.TotalHoje + divisao.Aporte;
        foreach (var c in divisao.Compras.Where(c => c.Ativo.EhRendaFixa || c.Ativo.Preco is not null))
        {
            texto.AppendLine($"Se todo o aporte fosse para {Nome(c.Ativo)}: ficaria com {P(Parte(c.Ativo.Valor + divisao.Aporte, comTudo))} da carteira.");
        }

        return texto.ToString();
    }

    private static string Conferir(string resposta, string dados, string conversa)
    {
        var daPessoa = FrasesDaIa.Numeros(conversa);
        var percentuais = FrasesDaIa.Percentuais(dados).Concat(daPessoa).ToList();
        var texto = FrasesDaIa.Manter(Texto(resposta), frase =>
            FrasesDaIa.Reais(frase).All(daPessoa.Contains)
            // Folga para "20%" no lugar de "19,9%".
            && FrasesDaIa.Percentuais(frase).All(v => percentuais.Any(c => Math.Abs(c - v) <= 0.5m)));
        return texto.Length == 0 ? SemExplicacao : texto;
    }

    private static string Texto(string resposta)
    {
        try
        {
            using var json = JsonDocument.Parse(resposta);
            return json.RootElement.ValueKind == JsonValueKind.Object ? json.RootElement.Texto("texto") : string.Empty;
        }
        catch (JsonException)
        {
            return string.Empty;
        }
    }

    private static string Nome(AtivoParaAporte ativo) => ativo.EhRendaFixa ? "Renda fixa" : ativo.Codigo ?? "outro ativo da bolsa";

    private static decimal Parte(decimal parte, decimal total) => total <= 0 ? 0m : parte / total * 100m;

    private static string P(decimal valor) => valor.ToString("0.0", Brasil) + "%";
}
