namespace HdsFinance.Domain;

/// <summary>
/// Como o mês está na manhã de hoje e o que costuma cair no dia. O percentual é quanto do que o mês deixa gastar já foi usado,
/// nulo enquanto o mês não tem movimento.
/// </summary>
public sealed record ComecoDoDia(MesDeReferencia Mes, int? PercentualUsado, int DiasQueFaltam, IReadOnlyList<string> ContasDeHoje)
{
    public static ComecoDoDia Calcular(
        IReadOnlyList<Transacao> transacoes, Categorizador categorizador, IReadOnlyCollection<RecorrenteDefinida> definidas, DateOnly hoje)
    {
        var mes = MesDeReferencia.De(hoje);
        return new ComecoDoDia(
            mes,
            ResumoDoDia.Projetar(transacoes, categorizador, definidas, hoje)?.PercentualDoLivreUsado,
            mes.UltimoDia.Day - hoje.Day,
            ResumoDoDia.ContasQueCaem(transacoes, categorizador, definidas, hoje));
    }
}
