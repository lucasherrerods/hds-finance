using HdsFinance.Application.Extratos;
using HdsFinance.Domain;

namespace HdsFinance.Api.Demonstracao;

public sealed record ResumoDoExtratoJson(
    int TransacoesNovas,
    int Duplicadas,
    IReadOnlyList<MesJson> Meses,
    PainelJson? Painel,
    IReadOnlyList<TransacaoJson> Transacoes,
    IReadOnlyList<string> Categorias,
    IReadOnlyList<GrupoDeCategoria> Grupos,
    CarteiraJson Carteira);

/// <summary>Valores aplicados líquidos (sem cotação nem rendimento). Classe é "RendaFixa" ou "RendaVariavel".</summary>
public sealed record CarteiraJson(
    IReadOnlyList<ProdutoJson> Produtos, IReadOnlyList<ClassesNoMesJson> PorMes, IReadOnlyList<ProventoJson> Proventos, decimal TotalDeProventos);

public sealed record ProdutoJson(string Nome, string Classe, decimal Aplicado);

public sealed record ClassesNoMesJson(int Ano, int Mes, decimal RendaFixa, decimal RendaVariavel);

public sealed record ProventoJson(DateOnly Data, string Ativo, decimal Valor);

public sealed record MesJson(
    int Ano,
    int Mes,
    decimal Entradas,
    decimal Saidas,
    decimal Resultado,
    decimal InvestimentosETransferencias,
    decimal? SaldoInicial,
    decimal? SaldoFinal,
    IReadOnlyList<GastoJson> GastosPorCategoria,
    InvestimentosJson Investimentos,
    decimal Emprestimos,
    SaidasPorMeioJson SaidasPorMeio);

/// <summary>As saídas pelo meio de pagamento; as três somam Saidas.</summary>
public sealed record SaidasPorMeioJson(decimal NaConta, decimal NoCartao, decimal AConfirmar);

/// <summary>Aplicado e resgatado no mês e o aplicado líquido desde o início do histórico, sem rendimentos.</summary>
public sealed record InvestimentosJson(decimal Aplicado, decimal Resgatado, decimal AplicadoAcumulado);

/// <summary>Grupo é o conjunto da categoria (Supermercado fica em Alimentação).</summary>
public sealed record GastoJson(string Categoria, decimal Valor, string Grupo)
{
    public static GastoJson De(GastoPorCategoria g) => new(g.Categoria, g.Valor, GruposDeCategoria.GrupoDe(g.Categoria));
}

public sealed record PainelJson(
    int Ano,
    int Mes,
    decimal GastoNoMes,
    decimal? GastoNoMesAnterior,
    decimal? VariacaoPercentual,
    decimal MediaDiaria,
    GastoDoDiaJson? MaiorGasto,
    IReadOnlyList<PontoDoRitmoJson> Ritmo,
    IReadOnlyList<GastoDoDiaJson> MapaDeCalor,
    IReadOnlyList<CategoriaComparadaJson> PrincipaisCategorias,
    IReadOnlyList<TransacaoJson> TransacoesRecentes);

public sealed record PontoDoRitmoJson(int Dia, decimal? AcumuladoAtual, decimal? AcumuladoAnterior);

/// <summary>DiaDaSemana vai de 0 (domingo) a 6 (sábado).</summary>
public sealed record GastoDoDiaJson(int Dia, int DiaDaSemana, int Semana, decimal Valor);

public sealed record CategoriaComparadaJson(string Categoria, decimal Atual, decimal? Anterior, decimal? VariacaoPercentual, string Grupo);

public sealed record TransacaoJson(DateOnly Data, string Descricao, string Categoria, decimal Valor, bool NoCartao, string Chave, bool Oculta, string Banco, string Grupo, bool Provisoria = false, bool Investimento = false);

public static class JsonDoResumo
{
    public static ResumoDoExtratoJson De(ResultadoDoResumo.Resumido resumido) => new(
        resumido.Importacao.Novas,
        resumido.Importacao.Duplicadas,
        resumido.Meses.Select(De).ToList(),
        resumido.Painel is null ? null : De(resumido.Painel),
        resumido.Transacoes.Select(De).ToList(),
        resumido.Categorias,
        GruposDeCategoria.Todos,
        De(CarteiraDeInvestimentos.De(resumido.Transacoes)));

    internal static CarteiraJson De(CarteiraDeInvestimentos c) => new(
        c.Produtos.Select(p => new ProdutoJson(p.Nome, p.Classe.ToString(), p.Aplicado)).ToList(),
        c.PorMes.Select(m => new ClassesNoMesJson(m.Mes.Ano, m.Mes.Mes, m.RendaFixa, m.RendaVariavel)).ToList(),
        c.Proventos.Select(p => new ProventoJson(p.Data, p.Ativo, p.Valor)).ToList(),
        c.TotalDeProventos);

    internal static MesJson De(ResumoMensal m) => new(
        m.Mes.Ano, m.Mes.Mes, m.Entradas, m.Saidas, m.Resultado,
        m.InvestimentosETransferencias, m.SaldoInicial, m.SaldoFinal,
        m.GastosPorCategoria.Select(GastoJson.De).ToList(),
        new InvestimentosJson(m.Investimentos.Aplicado, m.Investimentos.Resgatado, m.Investimentos.AplicadoAcumulado),
        m.Emprestimos,
        new SaidasPorMeioJson(m.SaidasPorMeio.NaConta, m.SaidasPorMeio.NoCartao, m.SaidasPorMeio.AConfirmar));

    internal static PainelJson De(PainelDoMes p) => new(
        p.Mes.Ano,
        p.Mes.Mes,
        p.GastoNoMes,
        p.GastoNoMesAnterior,
        p.VariacaoPercentual,
        p.MediaDiaria,
        p.MaiorGasto is null ? null : De(p.MaiorGasto),
        p.Ritmo.Select(r => new PontoDoRitmoJson(r.Dia, r.AcumuladoAtual, r.AcumuladoAnterior)).ToList(),
        p.MapaDeCalor.Select(De).ToList(),
        p.PrincipaisCategorias.Select(c => new CategoriaComparadaJson(c.Categoria, c.Atual, c.Anterior, c.VariacaoPercentual, GruposDeCategoria.GrupoDe(c.Categoria))).ToList(),
        p.TransacoesRecentes.Select(De).ToList());

    internal static TransacaoJson De(TransacaoCategorizada t) => new(t.Data, t.Descricao, t.Categoria, t.Valor, t.NoCartao, t.Chave, t.Oculta, t.Banco.ToString(), GruposDeCategoria.GrupoDe(t.Categoria), t.Provisoria, t.Investimento);

    private static GastoDoDiaJson De(GastoDoDia d) => new(d.Dia, (int)d.DiaDaSemana, d.Semana, d.Valor);
}
