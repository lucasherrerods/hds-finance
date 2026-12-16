using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using HdsFinance.Application.Admin;
using HdsFinance.Domain;

namespace HdsFinance.Application.Assistente;

/// <summary>
/// O conselho para perguntas abertas. A IA recebe só totais e propõe um texto e metas; as contas com as metas são
/// feitas aqui, e a frase que cita um valor que não estava no pedido é descartada.
/// </summary>
public static partial class Conselho
{
    public const string SemConselho = "Não consegui montar um conselho agora. Tente de novo em instantes.";

    public const string Instrucoes =
        "Você ajuda uma pessoa a organizar as finanças pessoais, em português do Brasil, com tom de conversa, direto e sem julgar. " +
        "Responda à última pergunta, levando em conta a conversa e os totais recebidos. Responda só com JSON no formato " +
        "{\"texto\":\"...\",\"metas\":[{\"nome\":\"...\",\"valor\":0}]}. " +
        "texto: no máximo 6 frases curtas, sem markdown. Nele, só cite valores em reais que estejam nos dados ou na conversa, escritos igual; " +
        "não some, não subtraia e não calcule porcentagens. " +
        "metas: até 5, só quando a pergunta pedir um plano ou recomendação de gasto; senão, lista vazia. Cada meta é o teto do mês " +
        "para um grupo da lista, com o nome igual, ou uma reserva para algo fora da lista, como Presentes. " +
        "As metas precisam ser realistas perto do costume e caber na renda. Não repita as metas no texto. " +
        "Não recomende investimentos, empréstimos nem produtos financeiros. Se faltar informação, diga o que falta.";

    private const int MesesNoPedido = 13;
    private const int MaximoDeMetas = 5;
    private const int TamanhoDoNome = 40;

    [GeneratedRegex(@"R\$\s*(\d[\d.]*(?:,\d{1,2})?)")]
    private static partial Regex ValorEmReais();

    [GeneratedRegex(@"\d[\d.]*(?:,\d{1,2})?")]
    private static partial Regex Numero();

    [GeneratedRegex(@"(?<=[.!?])\s+")]
    private static partial Regex FimDeFrase();

    /// <summary>Só totais e nomes de grupo: nenhuma descrição de transação nem de recorrente sai daqui.</summary>
    public static string Pedido(HistoricoConsultado historico, string conversa)
    {
        var meses = historico.Meses;
        var panorama = PanoramaDoMes.Montar(meses, meses[^1].Mes)!;
        var texto = new StringBuilder("Entradas e saídas por mês:\n");
        foreach (var mes in meses.TakeLast(MesesNoPedido))
        {
            texto.AppendLine($"- {Formato.Mes(mes.Mes)}: {Formato.Moeda(mes.Entradas)} | {Formato.Moeda(mes.Saidas)}");
        }

        texto.AppendLine($"Renda de costume: {Formato.Moeda(RendaDeCostume(meses))}");
        texto.AppendLine($"Gasto por grupo ({Formato.Mes(panorama.Mes)} | costume):");
        foreach (var grupo in panorama.Grupos)
        {
            texto.AppendLine($"- {grupo.Grupo}: {Formato.Moeda(grupo.Atual)} | {Formato.Moeda(Costume(panorama, grupo))}");
        }

        if (historico.Projecao is { } projecao)
        {
            texto.AppendLine($"{Formato.Mes(projecao.Mes)} ainda está em andamento: dia {projecao.DiasPassados} de {projecao.DiasNoMes}. " +
                $"Gasto previsto até o fim: {Formato.Moeda(projecao.GastoProjetado)}. Livre para gastar: {Formato.Moeda(projecao.Livre)}.");
        }

        if (historico.Recorrentes.Count > 0)
        {
            texto.AppendLine($"Contas recorrentes por mês: {Formato.Moeda(historico.Recorrentes.Sum(r => r.Valor))}");
        }

        foreach (var limite in historico.Orcamento)
        {
            texto.AppendLine($"Limite que a pessoa definiu para {limite.Grupo}: {Formato.Moeda(limite.Limite)}");
        }

        texto.Append("Grupos para as metas: ").AppendJoin(" | ", GruposDeCategoria.Todos.Select(g => g.Nome)).AppendLine();
        return texto.Append(conversa).ToString();
    }

    /// <summary>O texto conferido, as metas e as contas delas; ou o aviso, quando nada se aproveita.</summary>
    public static string Montar(string? resposta, string pedido, string conversa, IReadOnlyList<ResumoMensal> meses)
    {
        var (texto, propostas) = Ler(resposta);
        var conhecidos = ValorEmReais().Matches(pedido).Select(m => Valor(m.Groups[1].Value))
            .Concat(Numero().Matches(conversa).Select(m => Valor(m.Value)))
            .ToList();
        // Um real de folga: a IA pode citar o valor sem os centavos.
        var frases = FimDeFrase().Split(texto)
            .Where(frase => ValorEmReais().Matches(frase).All(m => conhecidos.Any(c => Math.Abs(c - Valor(m.Groups[1].Value)) < 1m)));

        var partes = new[] { string.Join(' ', frases).Trim(), Metas(propostas, meses) }.Where(p => p.Length > 0).ToList();
        return partes.Count == 0 ? SemConselho : string.Join("\n\n", partes);
    }

    private static string Metas(IEnumerable<(string Nome, decimal Valor)> propostas, IReadOnlyList<ResumoMensal> meses)
    {
        var panorama = PanoramaDoMes.Montar(meses, meses[^1].Mes)!;
        var costumes = panorama.Grupos.ToDictionary(g => g.Grupo, g => Costume(panorama, g));
        var metas = new Dictionary<string, decimal>(StringComparer.OrdinalIgnoreCase);
        var linhas = new List<string>();
        foreach (var (nome, valor) in propostas)
        {
            var conhecido = ConsultaDeGastos.NomeConhecido(nome);
            var ehGrupo = conhecido is not null && GruposDeCategoria.Todos.Any(g => g.Nome == conhecido);
            // Uma categoria já está dentro do grupo dela: contar as duas somaria o mesmo gasto duas vezes.
            if ((conhecido is not null && !ehGrupo) || metas.Count == MaximoDeMetas || !metas.TryAdd(conhecido ?? nome, valor))
            {
                continue;
            }

            linhas.Add(!ehGrupo ? $"• {nome}: reservar {Formato.Moeda(valor)}"
                : costumes.TryGetValue(conhecido!, out var costume) ? $"• {conhecido}: até {Formato.Moeda(valor)} (costume: {Formato.Moeda(costume)})"
                : $"• {conhecido}: até {Formato.Moeda(valor)}");
        }

        if (linhas.Count == 0)
        {
            return string.Empty;
        }

        var gastos = metas.Values.Sum() + costumes.Where(c => !metas.ContainsKey(c.Key)).Sum(c => c.Value);
        var renda = RendaDeCostume(meses);
        var sobra = renda - gastos;
        return $"Sugestão de metas para o mês:\n{string.Join('\n', linhas)}\n\n" +
            $"Com elas e o resto no costume, os gastos ficariam em {Formato.Moeda(gastos)}. " +
            $"Com a renda de costume, de {Formato.Moeda(renda)}, {(sobra < 0 ? "faltariam" : "sobrariam")} {Formato.Moeda(Math.Abs(sobra))}.";
    }

    /// <summary>A média dos meses anteriores; com um mês só no histórico, o próprio mês.</summary>
    private static decimal Costume(PanoramaDoMes panorama, GrupoNoPanorama grupo) => panorama.MesesNaMedia > 0 ? grupo.Media : grupo.Atual;

    private static decimal RendaDeCostume(IReadOnlyList<ResumoMensal> meses)
    {
        var anteriores = meses.SkipLast(1).TakeLast(AlertasDoMes.MesesDaMedia).ToList();
        return anteriores.Count == 0 ? meses[^1].Entradas : decimal.Round(anteriores.Average(m => m.Entradas), 2);
    }

    private static decimal Valor(string texto) =>
        decimal.TryParse(texto.Replace(".", string.Empty).Replace(',', '.'), NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var valor) ? valor : -1m;

    /// <summary>Resposta fora do formato vira texto vazio e nenhuma meta.</summary>
    private static (string Texto, IReadOnlyList<(string Nome, decimal Valor)> Metas) Ler(string? resposta)
    {
        if (string.IsNullOrWhiteSpace(resposta))
        {
            return (string.Empty, []);
        }

        try
        {
            using var json = JsonDocument.Parse(resposta);
            var raiz = json.RootElement;
            if (raiz.ValueKind != JsonValueKind.Object)
            {
                return (string.Empty, []);
            }

            var metas = new List<(string, decimal)>();
            if (raiz.TryGetProperty("metas", out var lista) && lista.ValueKind == JsonValueKind.Array)
            {
                foreach (var meta in lista.EnumerateArray().Where(m => m.ValueKind == JsonValueKind.Object))
                {
                    var nome = meta.Texto("nome");
                    if (nome.Length is > 0 and <= TamanhoDoNome && meta.TryGetProperty("valor", out var campo)
                        && campo.ValueKind == JsonValueKind.Number && campo.TryGetDecimal(out var valor) && valor is > 0 and < 10_000_000)
                    {
                        metas.Add((nome, valor));
                    }
                }
            }

            return (raiz.Texto("texto"), metas);
        }
        catch (JsonException)
        {
            return (string.Empty, []);
        }
    }
}
