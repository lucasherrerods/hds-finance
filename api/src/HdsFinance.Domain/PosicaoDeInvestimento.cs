namespace HdsFinance.Domain;

/// <summary>
/// O que o extrato da conta mostra dos investimentos: aplicações (dinheiro que saiu para investir) e resgates
/// (que voltou). O extrato não traz rendimento, então o acumulado é quanto foi aplicado de forma líquida
/// desde o primeiro mês do histórico, não o valor de mercado.
/// </summary>
public sealed record PosicaoDeInvestimento(decimal Aplicado, decimal Resgatado, decimal AplicadoAcumulado)
{
    public static PosicaoDeInvestimento Zerada { get; } = new(0m, 0m, 0m);

    public decimal LiquidoNoMes => Aplicado - Resgatado;

    public static PosicaoDeInvestimento Do(IEnumerable<Transacao> doMes, decimal acumuladoAnterior = 0m)
    {
        // Resgatar de um investimento e aplicar em outro no mesmo dia é só troca: conta a diferença do dia.
        var liquidoPorDia = doMes
            .Where(t => t.Tipo == TipoDeTransacao.MovimentacaoDeInvestimento)
            .GroupBy(t => t.Data)
            .Select(dia => dia.Sum(t => t.Valor))
            .ToList();
        var aplicado = -liquidoPorDia.Where(v => v < 0).Sum();
        var resgatado = liquidoPorDia.Where(v => v > 0).Sum();
        return new PosicaoDeInvestimento(aplicado, resgatado, acumuladoAnterior + aplicado - resgatado);
    }
}
