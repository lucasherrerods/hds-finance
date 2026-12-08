namespace HdsFinance.Domain;

public enum SituacaoDaRecorrente
{
    /// <summary>Ainda não apareceu no mês.</summary>
    Pendente,
    Paga,

    /// <summary>Apareceu no mês com valor acima do de costume.</summary>
    MaisCara,
}

public enum OrigemDaRecorrente
{
    /// <summary>Achada pela repetição e ainda sem resposta da pessoa.</summary>
    Sugerida,

    /// <summary>Confirmada ou adicionada pela pessoa.</summary>
    Confirmada,
}

/// <summary>Valor e dia são os da última vez antes do mês; ValorNoMes é o que já saiu no mês, se saiu.</summary>
public sealed record Recorrente(string Descricao, string Categoria, decimal Valor, int Dia, SituacaoDaRecorrente Situacao, decimal? ValorNoMes)
{
    public OrigemDaRecorrente Origem { get; init; } = OrigemDaRecorrente.Sugerida;
}

/// <summary>
/// A palavra da pessoa sobre um recorrente, pela descrição: ignorar uma sugestão, confirmar (com valor e dia, se quiser corrigir)
/// ou adicionar um que a detecção não achou. Para adicionar, valor e dia são obrigatórios.
/// </summary>
public sealed record RecorrenteDefinida(string Descricao, bool Ignorada = false, decimal? Valor = null, int? Dia = null)
{
    public string Chave => TextoNormalizado.ParaComparar(Descricao);
}

/// <summary>
/// Gastos que se repetem todo mês com valor parecido: assinaturas, aluguel, faculdade.
/// Fica de fora o que aparece várias vezes no mês (pedágio, café), parcela (tem tela própria) e o que parou de vir.
/// </summary>
public static class Recorrentes
{
    private const int MesesOlhados = 6;
    private const int MinimoDeMeses = 3;
    private const decimal VariacaoMaxima = 1.5m;
    private const decimal FolgaDoAumento = 1.05m;

    /// <summary>
    /// A detecção vira sugestão e a pessoa decide: ignorada some, confirmada perde a marca de sugestão (com o valor e o dia dela),
    /// e a adicionada entra mesmo sem se repetir, paga quando a mesma descrição aparece no mês.
    /// </summary>
    public static IReadOnlyList<Recorrente> Detectar(
        IEnumerable<Transacao> transacoes, Categorizador categorizador, MesDeReferencia mes, IReadOnlyCollection<RecorrenteDefinida> definidas)
    {
        var todas = transacoes.ToList();
        var porChave = definidas.GroupBy(d => d.Chave).ToDictionary(g => g.Key, g => g.Last());
        var resultado = new List<Recorrente>();
        foreach (var detectada in Detectar(todas, categorizador, mes))
        {
            var chave = TextoNormalizado.ParaComparar(detectada.Descricao);
            if (!porChave.Remove(chave, out var definida))
            {
                resultado.Add(detectada);
            }
            else if (!definida.Ignorada)
            {
                var valor = definida.Valor ?? detectada.Valor;
                resultado.Add(detectada with
                {
                    Valor = valor,
                    Dia = definida.Dia ?? detectada.Dia,
                    Situacao = SituacaoNoMes(detectada.ValorNoMes, valor),
                    Origem = OrigemDaRecorrente.Confirmada,
                });
            }
        }

        foreach (var definida in porChave.Values.Where(d => !d.Ignorada && d.Valor is > 0 && d.Dia is >= 1 and <= 31))
        {
            var doMes = todas.Where(t => t.EhGasto && t.Valor < 0 && mes.Contem(t.Data) && TextoNormalizado.ParaComparar(t.Descricao) == definida.Chave).ToList();
            var noMes = doMes.Count > 0 ? -doMes.Sum(t => t.Valor) : (decimal?)null;
            var categoria = categorizador.Categorizar(doMes.LastOrDefault() ?? new Transacao(mes.UltimoDia, -definida.Valor!.Value, definida.Descricao, TipoDeTransacao.Comum));
            resultado.Add(new Recorrente(definida.Descricao, categoria, definida.Valor!.Value, definida.Dia!.Value, SituacaoNoMes(noMes, definida.Valor.Value), noMes)
            {
                Origem = OrigemDaRecorrente.Confirmada,
            });
        }

        return resultado.OrderBy(r => r.Dia).ThenBy(r => r.Descricao, StringComparer.Ordinal).ToList();
    }

    private static SituacaoDaRecorrente SituacaoNoMes(decimal? noMes, decimal valor) => noMes switch
    {
        null => SituacaoDaRecorrente.Pendente,
        var v when v > valor * FolgaDoAumento => SituacaoDaRecorrente.MaisCara,
        _ => SituacaoDaRecorrente.Paga,
    };

    public static IReadOnlyList<Recorrente> Detectar(IEnumerable<Transacao> transacoes, Categorizador categorizador, MesDeReferencia mes)
    {
        var inicioDoMes = new DateOnly(mes.Ano, mes.Mes, 1);
        var inicio = inicioDoMes.AddMonths(-(MesesOlhados - 1));
        var gastos = transacoes
            .Where(t => t.EhGasto && t.Valor < 0 && t.Data >= inicio && t.Data <= mes.UltimoDia)
            .Where(t => !TextoNormalizado.ContemAlgum(t.Descricao, [TextoNormalizado.ParaComparar("parcela")]))
            .GroupBy(t => TextoNormalizado.ParaComparar(t.Descricao));

        var recorrentes = new List<Recorrente>();
        foreach (var grupo in gastos)
        {
            var porMes = grupo.GroupBy(t => new DateOnly(t.Data.Year, t.Data.Month, 1)).OrderBy(g => g.Key).ToList();
            var antes = porMes.Where(m => m.Key < inicioDoMes).ToList();
            if (porMes.Count < MinimoDeMeses || antes.Count == 0 || porMes.Any(m => m.Count() > 1))
            {
                continue;
            }

            var valores = porMes.Select(m => -m.Sum(t => t.Valor)).ToList();
            var ultimaVez = antes[^1].Single();
            var parou = porMes[^1].Key < inicioDoMes.AddMonths(-2);
            if (parou || valores.Max() > valores.Min() * VariacaoMaxima)
            {
                continue;
            }

            var valor = -ultimaVez.Valor;
            var noMes = porMes[^1].Key == inicioDoMes ? -porMes[^1].Single().Valor : (decimal?)null;
            var situacao = SituacaoNoMes(noMes, valor);
            var maisRecente = grupo.MaxBy(t => t.Data)!;
            recorrentes.Add(new Recorrente(maisRecente.Descricao, categorizador.Categorizar(maisRecente), valor, ultimaVez.Data.Day, situacao, noMes));
        }

        return recorrentes.OrderBy(r => r.Dia).ThenBy(r => r.Descricao, StringComparer.Ordinal).ToList();
    }
}
