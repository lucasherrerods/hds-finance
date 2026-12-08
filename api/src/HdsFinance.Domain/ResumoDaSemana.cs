namespace HdsFinance.Domain;

/// <summary>Um nome (descrição ou categoria) e quanto foi gasto nele.</summary>
public sealed record GastoDaSemana(string Nome, decimal Valor);

/// <summary>
/// A semana de segunda a domingo que terminou antes de hoje: quanto foi gasto, comparado à semana anterior,
/// a maior compra e a categoria que mais levou. Só gastos: investir e transferir não entram, e ocultas ficam de fora.
/// </summary>
public sealed record ResumoDaSemana(
    DateOnly Inicio,
    DateOnly Fim,
    decimal Gasto,
    decimal GastoDaSemanaAnterior,
    int Compras,
    GastoDaSemana? MaiorGasto,
    GastoDaSemana? CategoriaQueMaisGastou)
{
    public static ResumoDaSemana Calcular(IEnumerable<Transacao> transacoes, Categorizador regras, DateOnly hoje)
    {
        var diasDesdeSegunda = ((int)hoje.DayOfWeek + 6) % 7;
        var inicio = hoje.AddDays(-diasDesdeSegunda - 7);
        var fim = inicio.AddDays(6);
        var gastos = transacoes.Where(t => t.EhGasto).ToList();
        var daSemana = gastos.Where(t => t.Data >= inicio && t.Data <= fim).ToList();
        var anterior = gastos.Where(t => t.Data >= inicio.AddDays(-7) && t.Data < inicio).Sum(t => -t.Valor);

        var maior = daSemana.Where(t => t.Valor < 0).MinBy(t => t.Valor);
        var categoria = GastoPorCategoria.Somar(daSemana, regras).FirstOrDefault();
        return new ResumoDaSemana(
            inicio,
            fim,
            daSemana.Sum(t => -t.Valor),
            anterior,
            daSemana.Count(t => t.Valor < 0),
            maior is null ? null : new GastoDaSemana(maior.Descricao, -maior.Valor),
            categoria is null ? null : new GastoDaSemana(categoria.Categoria, categoria.Valor));
    }
}
