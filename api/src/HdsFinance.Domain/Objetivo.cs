namespace HdsFinance.Domain;

/// <summary>Só escolhe o ícone.</summary>
public enum TipoDeObjetivo
{
    Outro,
    Reserva,
    Viagem,
    Casa,
    Carro,
    Estudo,
    Compra,
}

/// <summary>
/// Uma meta de dinheiro. O guardado é o que a pessoa informou: nada sai do extrato nem mexe nas somas do mês.
/// PorMes é quanto ela pretende guardar por mês.
/// </summary>
public sealed record Objetivo(int Id, string Nome, decimal Meta, decimal Guardado, DateOnly? Prazo = null, decimal? PorMes = null, TipoDeObjetivo Tipo = TipoDeObjetivo.Outro)
{
    private const int MesesDemais = 1200;

    public decimal Falta => Math.Max(0, Meta - Guardado);

    public bool Realizado => Guardado >= Meta;

    /// <summary>Para baixo, para 99,9% não aparecer como completo.</summary>
    public int Percentual => (int)Math.Min(100, Math.Floor(Guardado / Meta * 100));

    public AndamentoDoObjetivo Andamento(DateOnly hoje)
    {
        if (Realizado)
        {
            return new AndamentoDoObjetivo(null, null, null, false);
        }

        var vencido = Prazo < hoje;
        // O mês do prazo ainda conta, mesmo que seja este.
        var meses = Prazo is { } prazo && !vencido ? Math.Max(1, ((prazo.Year - hoje.Year) * 12) + prazo.Month - hoje.Month) : (int?)null;
        var necessario = meses is { } m ? Math.Ceiling(Falta / m * 100) / 100 : (decimal?)null;
        DateOnly? previsao = null;
        if (PorMes is { } porMes && Falta / porMes <= MesesDemais)
        {
            var chegada = hoje.AddMonths((int)Math.Ceiling(Falta / porMes));
            previsao = new DateOnly(chegada.Year, chegada.Month, 1);
        }

        return new AndamentoDoObjetivo(necessario, PorMes is { } plano && necessario is { } preciso ? plano >= preciso : null, previsao, vencido);
    }
}

/// <summary>
/// PorMesNecessario: quanto guardar por mês para dar tempo. ChegaNoPrazo é nulo sem prazo ou sem plano.
/// Previsao é o mês em que o plano completa a meta.
/// </summary>
public sealed record AndamentoDoObjetivo(decimal? PorMesNecessario, bool? ChegaNoPrazo, DateOnly? Previsao, bool Vencido);
