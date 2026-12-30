namespace HdsFinance.Domain;

/// <summary>
/// O dia que está acabando e o que costuma cair amanhã. O percentual compara o gasto de hoje com o que dava para gastar;
/// é nulo quando não há compra ou renda para comparar, e passa de 100 quando o dia passou do limite.
/// </summary>
public sealed record ResumoDoDia(int Compras, bool SoDoAtalho, int? PercentualDoLimite, IReadOnlyList<string> ContasDeAmanha)
{
    public static ResumoDoDia Calcular(
        IReadOnlyList<Transacao> transacoes, Categorizador categorizador, IReadOnlyCollection<RecorrenteDefinida> definidas, DateOnly hoje)
    {
        var deHoje = transacoes.Where(t => t.EhGasto && t.Valor < 0 && t.Data == hoje).ToList();
        var projecao = deHoje.Count == 0 ? null : Projetar(transacoes, categorizador, definidas, hoje);
        return new ResumoDoDia(deHoje.Count, deHoje.Count > 0 && deHoje.All(LancamentoRapido.VeioDoAtalho), Percentual(projecao),
            ContasQueCaem(transacoes, categorizador, definidas, hoje.AddDays(1)));
    }

    /// <summary>As contas confirmadas que costumam cair no dia e ainda não foram pagas. Sugestão sem resposta pode estar errada, então não entra.</summary>
    internal static IReadOnlyList<string> ContasQueCaem(
        IReadOnlyList<Transacao> transacoes, Categorizador categorizador, IReadOnlyCollection<RecorrenteDefinida> definidas, DateOnly dia) =>
        Recorrentes.Detectar(transacoes, categorizador, MesDeReferencia.De(dia), definidas)
            .Where(r => r.Origem == OrigemDaRecorrente.Confirmada && r.Situacao == SituacaoDaRecorrente.Pendente && CaiEm(r.Dia, dia))
            .Select(r => r.Descricao)
            .ToList();

    internal static ProjecaoDoMes? Projetar(
        IReadOnlyList<Transacao> transacoes, Categorizador categorizador, IReadOnlyCollection<RecorrenteDefinida> definidas, DateOnly hoje) =>
        ProjecaoDoMes.Calcular(transacoes, Recorrentes.Detectar(transacoes, categorizador, MesDeReferencia.De(hoje), definidas), hoje);

    private static int? Percentual(ProjecaoDoMes? projecao) => projecao switch
    {
        null or { EntradasPrevistas: <= 0 } => null,
        { LimiteDeHoje: <= 0 } => int.MaxValue,
        _ => (int)Math.Min(int.MaxValue, Math.Max(0m, Math.Round(projecao.GastoDeHoje / projecao.LimiteDeHoje * 100))),
    };

    // Uma conta do dia 31 cai no último dia dos meses mais curtos.
    private static bool CaiEm(int dia, DateOnly data) => Math.Min(dia, DateTime.DaysInMonth(data.Year, data.Month)) == data.Day;
}
