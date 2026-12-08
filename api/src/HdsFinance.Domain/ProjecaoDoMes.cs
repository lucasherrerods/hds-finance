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
    decimal SobraProjetada,
    decimal Livre,
    decimal LivrePorDia,
    decimal SaldoProjetado)
{
    private const int MesesDeCostume = 3;

    public int DiasQueFaltam => DiasNoMes - DiasPassados;

    /// <summary>O que já saiu hoje, com as compras avisadas pelo atalho.</summary>
    public decimal GastoDeHoje { get; init; }

    /// <summary>
    /// Quanto dá para gastar hoje: o livre do começo do dia repartido entre hoje e os dias que faltam.
    /// Gastar hoje não muda o limite de hoje, só o dos próximos dias. Zero quando o livre acabou.
    /// </summary>
    public decimal LimiteDeHoje => Math.Max(0m, Math.Round((Livre + GastoDeHoje) / (DiasQueFaltam + 1), 2));

    /// <summary>Negativo quando hoje já passou do limite.</summary>
    public decimal RestaHoje => LimiteDeHoje - GastoDeHoje;

    /// <summary>
    /// Quanto do que o mês deixa gastar (a renda menos o investido) já foi usado, de 0 a 100, ou mais quando passou.
    /// Sem nada disponível, conta como todo usado.
    /// </summary>
    public int PercentualDoLivreUsado
    {
        get
        {
            var disponivel = EntradasPrevistas - InvestidoNoMes;
            return disponivel <= 0 ? 100 : (int)Math.Max(0m, Math.Round((disponivel - Livre) / disponivel * 100m));
        }
    }

    /// <summary>
    /// O que é recorrente não entra no ritmo: o que já saiu conta uma vez, e o que falta entra pelo valor de costume.
    /// O resto do mês mistura o ritmo de agora com o gasto por dia dos últimos meses, e o ritmo pesa mais conforme o mês anda:
    /// assim, uma compra grande no começo não é multiplicada pelo mês inteiro. Sem meses anteriores, vale só o ritmo.
    /// O costume é a mediana dos meses, para um mês fora da curva (uma viagem) não puxar o resto.
    /// A renda prevista é o que já entrou ou o costume, o que for maior.
    /// Investir não é gastar, então a sobra (o resultado do mês) não desconta o investido. Mas o dinheiro investido não está livre:
    /// o livre é a renda menos o investido, o já gasto e as recorrentes que faltam, e o saldo previsto é a renda menos o investido e o gasto previsto.
    /// O saldo que já estava na conta antes do mês fica de fora: o livre é o que este mês deixa gastar.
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
            var gastoDeCostume = Mediana(anteriores.Select(g => g.Where(t => t.EhGasto).Sum(t => -t.Valor)));
            var costumePorDia = Math.Max(0m, gastoDeCostume - recorrentes.Sum(r => r.Valor)) / diasNoMes;
            var pesoDoRitmo = (decimal)hoje.Day / diasNoMes;
            porDia = pesoDoRitmo * ritmo + (1 - pesoDoRitmo) * costumePorDia;
            entradasPrevistas = Math.Max(entradas, Math.Round(anteriores.Average(g => g.Where(EhEntrada).Sum(t => t.Valor)), 2));
        }

        var diasQueFaltam = diasNoMes - hoje.Day;
        var projetado = Math.Round(gasto + porDia * diasQueFaltam + pendentes, 2);
        var livre = entradasPrevistas - investido - gasto - pendentes;
        var livrePorDia = Math.Round(diasQueFaltam > 0 ? livre / diasQueFaltam : livre, 2);
        return new ProjecaoDoMes(
            mes, hoje.Day, diasNoMes, gasto, projetado, pendentes, entradasPrevistas, investido,
            entradasPrevistas - projetado, livre, livrePorDia, entradasPrevistas - investido - projetado)
        {
            GastoDeHoje = doMes.Where(t => t.Data == hoje && t.EhGasto).Sum(t => -t.Valor),
        };
    }

    private static decimal Mediana(IEnumerable<decimal> valores)
    {
        var ordenados = valores.Order().ToList();
        var meio = ordenados.Count / 2;
        return ordenados.Count % 2 == 1 ? ordenados[meio] : (ordenados[meio - 1] + ordenados[meio]) / 2;
    }

    private static bool EhEntrada(Transacao t) => t.ContaNoFluxoDeCaixa && t.Tipo == TipoDeTransacao.Comum && t.Valor > 0;
}
