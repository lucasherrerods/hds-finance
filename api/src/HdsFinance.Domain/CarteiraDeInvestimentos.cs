using System.Globalization;
using System.Text.RegularExpressions;

namespace HdsFinance.Domain;

public enum ClasseDeInvestimento
{
    RendaFixa,
    RendaVariavel,
}

/// <summary>Aplicado líquido: o que saiu da conta para o produto menos o que voltou. Não é valor de mercado.</summary>
public sealed record ProdutoNaCarteira(string Nome, ClasseDeInvestimento Classe, decimal Aplicado);

/// <summary>Aplicado líquido acumulado de cada classe até o fim do mês.</summary>
public sealed record ClassesNoMes(MesDeReferencia Mes, decimal RendaFixa, decimal RendaVariavel);

public sealed record ProventoDoAtivo(string Ativo, decimal Valor);

/// <summary>
/// Onde está o dinheiro investido, a partir só do extrato: cada produto pelo nome, a classe dele e os proventos da B3.
/// O extrato não traz cotação nem rendimento, então os valores são o que foi aplicado menos o que voltou.
/// </summary>
public sealed partial record CarteiraDeInvestimentos(
    IReadOnlyList<ProdutoNaCarteira> Produtos,
    IReadOnlyList<ClassesNoMes> PorMes,
    IReadOnlyList<ProventoDoAtivo> Proventos)
{
    public const string NomeDaBolsa = "Bolsa (B3)";

    public decimal TotalDeProventos => Proventos.Sum(p => p.Valor);

    private static readonly string[] TermosDaBolsa = ["DEBITO B3", "CREDITO B3", "NOTA BOV"];
    private static readonly string[] TermosDeRendaFixa = ["APLICACAO", "RESGATE", "CDB", "LCI", "LCA", "TESOURO", "RDB", "POUPANCA"];
    private static readonly string[] TermosDeProvento = ["CREDITO EVENTO B3"];
    private static readonly string[] PrefixosDaDescricao = ["APLICACAO", "RESGATE"];
    private static readonly string[] SufixosDaDescricao = ["BANCO INTER S A", "BANCO INTER SA", "BANCO INTER"];

    public static CarteiraDeInvestimentos De(IEnumerable<TransacaoCategorizada> transacoes)
    {
        var visiveis = transacoes.Where(t => !t.Oculta).ToList();

        var movimentos = visiveis
            .Where(t => t.Categoria == TransacaoCategorizada.CategoriaDeMovimentacaoInterna)
            .Select(t => (Transacao: t, Produto: ProdutoDe(t.Descricao)))
            .Where(m => m.Produto is not null)
            .Select(m => (m.Transacao, Produto: m.Produto!.Value))
            .OrderBy(m => m.Transacao.Data)
            .ToList();

        var produtos = movimentos
            .GroupBy(m => m.Produto)
            .Select(g => new ProdutoNaCarteira(g.Key.Nome, g.Key.Classe, -g.Sum(m => m.Transacao.Valor)))
            .OrderByDescending(p => p.Aplicado)
            .ToList();

        return new CarteiraDeInvestimentos(produtos, EvolucaoDe(movimentos), ProventosDe(visiveis));
    }

    private static List<ClassesNoMes> EvolucaoDe(List<(TransacaoCategorizada Transacao, (string Nome, ClasseDeInvestimento Classe) Produto)> movimentos)
    {
        var evolucao = new List<ClassesNoMes>();
        decimal fixa = 0m, variavel = 0m;
        foreach (var mes in movimentos.GroupBy(m => MesDeReferencia.De(m.Transacao.Data)))
        {
            fixa -= mes.Where(m => m.Produto.Classe == ClasseDeInvestimento.RendaFixa).Sum(m => m.Transacao.Valor);
            variavel -= mes.Where(m => m.Produto.Classe == ClasseDeInvestimento.RendaVariavel).Sum(m => m.Transacao.Valor);
            evolucao.Add(new ClassesNoMes(mes.Key, fixa, variavel));
        }
        return evolucao;
    }

    private static List<ProventoDoAtivo> ProventosDe(IEnumerable<TransacaoCategorizada> visiveis) => visiveis
        .Where(t => t.Valor > 0 && TextoNormalizado.ContemAlgum(t.Descricao, TermosDeProvento))
        .Select(t => (Ativo: Ticker().Match(t.Descricao.ToUpperInvariant()), t.Valor))
        .Where(p => p.Ativo.Success)
        .GroupBy(p => p.Ativo.Value)
        .Select(g => new ProventoDoAtivo(g.Key, g.Sum(p => p.Valor)))
        .OrderByDescending(p => p.Valor)
        .ToList();

    private static (string Nome, ClasseDeInvestimento Classe)? ProdutoDe(string descricao)
    {
        if (TextoNormalizado.ContemAlgum(descricao, TermosDaBolsa))
        {
            return (NomeDaBolsa, ClasseDeInvestimento.RendaVariavel);
        }
        if (!TextoNormalizado.ContemAlgum(descricao, TermosDeRendaFixa))
        {
            return null;
        }
        return (NomeDoProduto(descricao), ClasseDeInvestimento.RendaFixa);
    }

    /// <summary>"Resgate Cdb Exemplo Banco Inter S A" vira "Cdb Exemplo": a mesma aplicação e o mesmo resgate caem no mesmo produto.</summary>
    private static string NomeDoProduto(string descricao)
    {
        var palavras = TextoNormalizado.ParaComparar(descricao).Split(' ', StringSplitOptions.RemoveEmptyEntries).ToList();
        if (palavras.Count > 1 && PrefixosDaDescricao.Contains(palavras[0]))
        {
            palavras.RemoveAt(0);
        }
        var nome = string.Join(' ', palavras);
        foreach (var sufixo in SufixosDaDescricao)
        {
            if (nome.EndsWith(" " + sufixo, StringComparison.Ordinal))
            {
                nome = nome[..^(sufixo.Length + 1)];
                break;
            }
        }
        return CultureInfo.GetCultureInfo("pt-BR").TextInfo.ToTitleCase(nome.ToLowerInvariant());
    }

    [GeneratedRegex(@"\b[A-Z]{4}\d{1,2}\b")]
    private static partial Regex Ticker();
}
