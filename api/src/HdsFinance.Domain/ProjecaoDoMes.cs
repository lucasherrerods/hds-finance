namespace HdsFinance.Domain;

/// <summary>Como o mês em andamento deve fechar, se os gastos seguirem o ritmo do mês e o costume dos meses anteriores.</summary>
public sealed record ProjecaoDoMes(
    MesDeReferencia Mes,
    int DiasPassados,
    int DiasNoMes,
    decimal GastoAteAgora,
    decimal GastoProjetado,
    decimal RecorrentesPendentes,
    decimal EntradasPrevistas,
    decimal InvestidoNoMes,
    decimal SobraProjetada)
{
    private const int MesesDeCostume = 3;

    /// <summary>
    /// O que é recorrente não entra no ritmo: o que já saiu conta uma vez, e o que falta entra pelo valor de costume.
    /// O resto do mês mistura o ritmo de agora com o gasto por dia dos últimos meses, e o ritmo pesa mais conforme o mês anda:
    /// assim, uma compra grande no começo não é multiplicada pelo mês inteiro. Sem meses anteriores, vale só o ritmo.
    /// A renda prevista é o que já entrou ou o costume, o que for maior. Investir não é gastar: o investido só é informado.
    /// Sem movimento no mês de hoje, não há o que projetar.
    /// </summary>
    public static ProjecaoDoMes? Calcular(IEnumerable<Transacao> transacoes, IReadOnlyList<Recorrente> recorrentes, DateOnly hoje)
    {
        var mes = new MesDeReferencia(hoje.Year, hoje.Month);
        var todas = transacoes.ToList();
        var doMes = todas.Where(t => mes.Contem(t.Data) && t.Data <= hoje).ToList();
        if (doMes.Count == 0)
        {
            return null;
        }

        var gasto = doMes.Where(t => t.EhGasto).Sum(t => -t.Valor);
        var entradas = doMes.Where(EhEntrada).Sum(t => t.Valor);
        var investido = -doMes.Where(t => !t.Oculta && t.Tipo == TipoDeTransacao.MovimentacaoDeInvestimento).Sum(t => t.Valor);
        var recorrentesPagas = recorrentes.Sum(r => r.ValorNoMes ?? 0m);
        var pendentes = recorrentes.Where(r => r.Situacao == SituacaoDaRecorrente.Pendente).Sum(r => r.Valor);

        var diasNoMes = DateTime.DaysInMonth(mes.Ano, mes.Mes);
        var ritmo = Math.Max(0m, gasto - recorrentesPagas) / hoje.Day;

        var anteriores = todas
            .Where(t => t.Data < new DateOnly(mes.Ano, mes.Mes, 1))
            .GroupBy(t => new MesDeReferencia(t.Data.Year, t.Data.Month))
            .OrderByDescending(g => g.Key.Ano).ThenByDescending(g => g.Key.Mes)
            .Take(MesesDeCostume)
            .ToList();

        var porDia = ritmo;
        var entradasPrevistas = entradas;
        if (anteriores.Count > 0)
        {
            var gastoDeCostume = anteriores.Average(g => g.Where(t => t.EhGasto).Sum(t => -t.Valor));
            var costumePorDia = Math.Max(0m, gastoDeCostume - recorrentes.Sum(r => r.Valor)) / diasNoMes;
            var pesoDoRitmo = (decimal)hoje.Day / diasNoMes;
            porDia = pesoDoRitmo * ritmo + (1 - pesoDoRitmo) * costumePorDia;
            entradasPrevistas = Math.Max(entradas, Math.Round(anteriores.Average(g => g.Where(EhEntrada).Sum(t => t.Valor)), 2));
        }

        var projetado = Math.Round(gasto + porDia * (diasNoMes - hoje.Day) + pendentes, 2);
        return new ProjecaoDoMes(mes, hoje.Day, diasNoMes, gasto, projetado, pendentes, entradasPrevistas, investido, entradasPrevistas - projetado);
    }

    private static bool EhEntrada(Transacao t) => t.ContaNoFluxoDeCaixa && t.Tipo == TipoDeTransacao.Comum && t.Valor > 0;
}
