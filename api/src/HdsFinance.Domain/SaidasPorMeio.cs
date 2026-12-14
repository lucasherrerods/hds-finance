namespace HdsFinance.Domain;

/// <summary>
/// As saídas do mês pelo meio de pagamento. NoCartao é o que veio de fatura ou de print, com os estornos abatidos;
/// AConfirmar é o aviso do atalho, que pode ter sido no débito ou no crédito. As partes somam as saídas.
/// </summary>
public sealed record SaidasPorMeio(decimal NaConta, decimal NoCartao, decimal AConfirmar)
{
    public static readonly SaidasPorMeio Zeradas = new(0m, 0m, 0m);

    public decimal Total => NaConta + NoCartao + AConfirmar;

    public static SaidasPorMeio Separar(IEnumerable<Transacao> gastos)
    {
        var lista = gastos.ToList();
        return new SaidasPorMeio(
            -lista.Where(t => !t.EhDoCartao && !t.AConfirmar).Sum(t => t.Valor),
            -lista.Where(t => t.EhDoCartao).Sum(t => t.Valor),
            -lista.Where(t => t.AConfirmar).Sum(t => t.Valor));
    }
}
