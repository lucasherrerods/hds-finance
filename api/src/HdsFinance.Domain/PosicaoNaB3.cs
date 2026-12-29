namespace HdsFinance.Domain;

/// <summary>
/// Um ativo da posição da B3. O código é o de negociação; renda fixa não tem.
/// Título é o código do papel de renda fixa, que não muda de um arquivo para o outro e separa dois CDBs do mesmo banco.
/// </summary>
public sealed record AtivoNaB3(string Nome, string? Codigo, ClasseDeInvestimento Classe, decimal Quantidade, decimal Valor,
    string? Titulo = null, DateOnly? Vencimento = null)
{
    /// <summary>Quando o banco emitiu o título; a aplicação foi nesse dia ou pouco antes.</summary>
    public DateOnly? Emissao { get; init; }

    /// <summary>A B3 só informa no Tesouro Direto.</summary>
    public decimal? Aplicado { get; init; }

    /// <summary>Identifica o ativo dentro da posição e de um arquivo para o outro.</summary>
    public string Chave => Codigo ?? Titulo ?? Nome;
}

/// <summary>Quanto valia cada ativo no dia em que a pessoa exportou o arquivo da B3.</summary>
public sealed record PosicaoNaB3(DateOnly Data, IReadOnlyList<AtivoNaB3> Ativos);

/// <summary>
/// Os ativos da B3 mais os produtos que só o extrato conhece, estes pelo que foi aplicado.
/// Fica fora de todas as somas do mês.
/// </summary>
public sealed record ValorDaCarteira(DateOnly Data, IReadOnlyList<AtivoNaB3> Ativos, IReadOnlyList<ProdutoNaCarteira> SoNoExtrato)
{
    private static readonly string[] TiposDeRendaFixa = ["CDB", "RDB", "LCI", "LCA", "TESOURO"];

    public decimal RendaFixa => Da(ClasseDeInvestimento.RendaFixa);

    public decimal RendaVariavel => Da(ClasseDeInvestimento.RendaVariavel);

    public decimal Total => RendaFixa + RendaVariavel;

    /// <summary>
    /// O nome do CDB no extrato não é o da B3, então a comparação é pelo tipo: se a B3 traz algum CDB, os do extrato saem.
    /// Assim o mesmo dinheiro nunca conta duas vezes.
    /// </summary>
    public static ValorDaCarteira Juntar(PosicaoNaB3 posicao, CarteiraDeInvestimentos carteira)
    {
        var temBolsa = posicao.Ativos.Any(a => a.Classe == ClasseDeInvestimento.RendaVariavel);
        var tipos = TiposDeRendaFixa
            .Where(t => posicao.Ativos.Any(a => a.Classe == ClasseDeInvestimento.RendaFixa && TextoNormalizado.ContemAlgum(a.Nome, [t])))
            .ToList();
        return new ValorDaCarteira(
            posicao.Data,
            posicao.Ativos.OrderByDescending(a => a.Valor).ToList(),
            carteira.Produtos.Where(p => p.Aplicado > 0 && !EstaNaB3(p)).ToList());

        bool EstaNaB3(ProdutoNaCarteira p) =>
            p.Classe == ClasseDeInvestimento.RendaVariavel ? temBolsa : TextoNormalizado.ContemAlgum(p.Nome, tipos);
    }

    private decimal Da(ClasseDeInvestimento classe) =>
        Ativos.Where(a => a.Classe == classe).Sum(a => a.Valor) + SoNoExtrato.Where(p => p.Classe == classe).Sum(p => p.Aplicado);
}
