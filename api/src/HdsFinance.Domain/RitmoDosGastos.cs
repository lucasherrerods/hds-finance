namespace HdsFinance.Domain;

/// <summary>
/// Como os gastos andam, para o widget: o gasto de cada um dos últimos sete dias, de seis dias atrás até hoje,
/// e quanto o mês até hoje gastou a mais (ou a menos) que o mês passado até o mesmo dia, em pontos percentuais.
/// </summary>
public sealed record RitmoDosGastos(IReadOnlyList<decimal> UltimosSeteDias, int? ContraMesPassado)
{
    public static RitmoDosGastos Calcular(IEnumerable<Transacao> transacoes, DateOnly hoje)
    {
        var gastos = transacoes.Where(t => t.EhGasto).ToList();
        decimal GastoEntre(DateOnly de, DateOnly ate) => gastos.Where(t => t.Data >= de && t.Data <= ate).Sum(t => -t.Valor);

        var semana = Enumerable.Range(0, 7).Select(i => hoje.AddDays(i - 6)).Select(dia => GastoEntre(dia, dia)).ToList();

        var inicioDoMes = new DateOnly(hoje.Year, hoje.Month, 1);
        var inicioDoPassado = inicioDoMes.AddMonths(-1);
        var mesmoDiaNoPassado = new DateOnly(inicioDoPassado.Year, inicioDoPassado.Month, Math.Min(hoje.Day, DateTime.DaysInMonth(inicioDoPassado.Year, inicioDoPassado.Month)));
        var agora = GastoEntre(inicioDoMes, hoje);
        var antes = GastoEntre(inicioDoPassado, mesmoDiaNoPassado);
        int? contra = antes > 0 ? (int)Math.Round((agora - antes) / antes * 100m, MidpointRounding.AwayFromZero) : null;

        return new RitmoDosGastos(semana, contra);
    }
}
