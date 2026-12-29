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

/// <summary>Um achado que a pessoa guardou no objetivo, como o anúncio de um carro.</summary>
public sealed record LinkDoObjetivo(string Endereco, string? Nome = null, string? Foto = null);

/// <summary>
/// Uma meta de dinheiro. O guardado é o que a pessoa informou: nada sai do extrato nem mexe nas somas do mês.
/// PorMes é quanto ela pretende guardar por mês.
/// </summary>
public sealed record Objetivo(int Id, string Nome, decimal Meta, decimal Guardado, DateOnly? Prazo = null, decimal? PorMes = null, TipoDeObjetivo Tipo = TipoDeObjetivo.Outro)
{
    private const int MesesDemais = 1200;

    /// <summary>Os papéis de renda fixa da B3 que são deste objetivo. Com eles, o guardado é a soma do que valem.</summary>
    public IReadOnlyList<string> Titulos { get; init; } = [];

    /// <summary>Quanto do que vai para a renda fixa no aporte do mês é deste objetivo. Com ele, o PorMes é calculado.</summary>
    public int? PercentualDaRendaFixa { get; init; }

    public IReadOnlyList<LinkDoObjetivo> Links { get; init; } = [];

    /// <summary>
    /// O guardado e o plano por mês pelos vínculos. Sem posição ou sem aporte para calcular, valem os últimos números salvos.
    /// Título que saiu da posição foi resgatado ou venceu, e conta zero.
    /// </summary>
    public Objetivo Atualizado(PosicaoNaB3? posicao, decimal? rendaFixaPorMes) => this with
    {
        Guardado = Titulos.Count > 0 && posicao is not null
            ? posicao.Ativos.Where(a => a.Titulo is not null && Titulos.Contains(a.Titulo)).Sum(a => a.Valor)
            : Guardado,
        PorMes = PercentualDaRendaFixa is { } parte && rendaFixaPorMes is { } total
            ? Math.Round(total * parte / 100m, 2) is > 0 and var valor ? valor : null
            : PorMes,
    };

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
