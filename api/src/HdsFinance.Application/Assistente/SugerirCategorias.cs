using System.Text;
using System.Text.Json;
using HdsFinance.Domain;

namespace HdsFinance.Application.Assistente;

/// <summary>Categoria nula é o gasto que a IA não soube classificar: a pessoa escolhe à mão.</summary>
public sealed record SugestaoDeCategoria(string Descricao, string? Categoria, int Quantidade, decimal Valor);

/// <summary>Os itens vêm mesmo quando a IA não respondeu, todos sem categoria.</summary>
public sealed record SugestoesDeCategoria(bool IaRespondeu, IReadOnlyList<SugestaoDeCategoria> Itens);

/// <summary>Quantos gastos sem categoria o mês tem, para o admin escolher o que mandar para a IA.</summary>
public sealed record MesSemCategoria(int Ano, int Mes, int Quantidade);

/// <summary>
/// Pede à IA uma categoria para os gastos que as regras não reconheceram. Só sugere: o admin aceita no painel,
/// e o aceite vira categoria aprendida, então a mesma descrição não volta para a IA.
/// Aqui a descrição vai para a IA, por isso o caso de uso só existe na área admin, com os dados do próprio admin.
/// </summary>
public sealed class SugerirCategorias(IAssistente assistente, MemoriaDoAssistente memoria, Categorizador categorizador)
{
    /// <summary>Para o pedido caber no limite gratuito, vão as descrições que mais pesam.</summary>
    public const int Limite = 40;

    public const string Instrucoes =
        "Você classifica gastos de extrato bancário brasileiro. Para cada descrição recebida, escolha exatamente uma " +
        "categoria da lista dada, ou deixe de fora se não tiver segurança. Responda só com JSON no formato " +
        "{\"sugestoes\":[{\"descricao\":\"...\",\"categoria\":\"...\"}]}, copiando a descrição como veio.";

    /// <summary>Não chama a IA: só conta o que ela receberia em cada mês.</summary>
    public IReadOnlyList<MesSemCategoria> MesesSemCategoria(IEnumerable<Transacao> transacoes) =>
        SemCategoria(transacoes)
            .GroupBy(t => (t.Data.Year, t.Data.Month))
            .OrderByDescending(g => g.Key)
            .Select(g => new MesSemCategoria(g.Key.Year, g.Key.Month, g.Count()))
            .ToList();

    /// <summary>Também sem IA: quantos lugares diferentes ficaram sem categoria.</summary>
    public int ContarLugares(IEnumerable<Transacao> transacoes) =>
        SemCategoria(transacoes).Select(t => NomeDoLugar.De(t.Descricao)).Distinct().Count();

    /// <summary>Sem mês, vão todos os meses.</summary>
    public async Task<SugestoesDeCategoria> ExecutarAsync(IEnumerable<Transacao> transacoes, MesDeReferencia? mes = null, CancellationToken cancelamento = default)
    {
        var semCategoria = SemCategoria(transacoes)
            .Where(t => mes is not { } escolhido || escolhido.Contem(t.Data))
            .GroupBy(t => NomeDoLugar.De(t.Descricao))
            .Select(g => new SugestaoDeCategoria(g.First().Descricao.Trim(), null, g.Count(), -g.Sum(t => t.Valor)))
            .OrderByDescending(s => s.Valor)
            .Take(Limite)
            .ToList();
        if (semCategoria.Count == 0)
        {
            return new SugestoesDeCategoria(true, []);
        }

        // O nome de uma pessoa não diz o motivo do gasto: não sai daqui, e quem escolhe é a própria pessoa.
        var paraIa = semCategoria.Where(s => !NomeDoLugar.PareceTransferenciaParaPessoa(s.Descricao)).ToList();
        if (paraIa.Count == 0)
        {
            return new SugestoesDeCategoria(true, semCategoria);
        }

        var escolhas = categorizador.Categorias.Where(c => c != Categorizador.SemCategoria).ToList();
        var pedido = new StringBuilder("Categorias: ").AppendJoin(" | ", escolhas).AppendLine().AppendLine("Descrições:");
        foreach (var item in paraIa)
        {
            pedido.AppendLine(item.Descricao);
        }

        var resposta = await memoria.ObterAsync(assistente, Instrucoes, pedido.ToString(), true, cancelamento, r => Ler(r) is not null);
        if (Ler(resposta) is not { } lidas)
        {
            return new SugestoesDeCategoria(false, semCategoria);
        }

        // A IA nem sempre copia o texto como veio: caixa, acento e espaços não podem derrubar a sugestão.
        var categorias = escolhas.ToLookup(TextoNormalizado.ParaComparar);
        var porDescricao = lidas
            .Select(s => (Descricao: TextoNormalizado.ParaComparar(s.Descricao), Categoria: categorias[TextoNormalizado.ParaComparar(s.Categoria)].FirstOrDefault()))
            .Where(s => s.Categoria is not null)
            .ToLookup(s => s.Descricao, s => s.Categoria);
        return new SugestoesDeCategoria(true, semCategoria
            .Select(s => s with { Categoria = porDescricao[TextoNormalizado.ParaComparar(s.Descricao)].FirstOrDefault() })
            .OrderBy(s => s.Categoria is null)
            .ToList());
    }

    private IEnumerable<Transacao> SemCategoria(IEnumerable<Transacao> transacoes) =>
        transacoes.Where(t => t.EhGasto && categorizador.Categorizar(t) == Categorizador.SemCategoria);

    /// <summary>Nulo quando não veio resposta ou ela está fora do formato: a IA nunca derruba o painel.</summary>
    private static IReadOnlyList<(string Descricao, string Categoria)>? Ler(string? resposta)
    {
        if (string.IsNullOrWhiteSpace(resposta))
        {
            return null;
        }

        try
        {
            using var json = JsonDocument.Parse(resposta);
            if (json.RootElement.ValueKind != JsonValueKind.Object || !json.RootElement.TryGetProperty("sugestoes", out var lista) || lista.ValueKind != JsonValueKind.Array)
            {
                return null;
            }

            return lista.EnumerateArray()
                .Where(s => s.ValueKind == JsonValueKind.Object)
                .Select(s => (s.Texto("descricao"), s.Texto("categoria")))
                .Where(s => s.Item1.Length > 0 && s.Item2.Length > 0)
                .ToList();
        }
        catch (JsonException)
        {
            return null;
        }
    }
}
