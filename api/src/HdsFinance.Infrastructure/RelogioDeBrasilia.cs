namespace HdsFinance.Infrastructure;

/// <summary>
/// O servidor roda em UTC, três horas à frente: sem isto, a compra das 21h30 seria de amanhã e o resumo do dia sairia errado.
/// </summary>
public sealed class RelogioDeBrasilia : TimeProvider
{
    public override TimeZoneInfo LocalTimeZone { get; } = TimeZoneInfo.FindSystemTimeZoneById("America/Sao_Paulo");
}
