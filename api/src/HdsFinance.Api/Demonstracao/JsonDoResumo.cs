using HdsFinance.Application.Admin;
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
    CarteiraJson Carteira,
    IReadOnlyList<RetrospectivaJson> Retrospectivas,
    IReadOnlyList<AnomaliaJson> Anomalias);

/// <summary>O ano em poucos números, do mais recente para o mais antigo. DiaDaSemana vai de 0 (domingo) a 6 (sábado).</summary>
public sealed record RetrospectivaJson(
    int Ano, int Meses, decimal Entradas, decimal Saidas, decimal Sobra, int? PercentualGuardado, decimal Investido,
    MesComValorJson MesMaisCaro, MesComValorJson MesMaisEconomico, IReadOnlyList<GastoJson> Categorias,
    TransacaoJson? MaiorGasto, LugarJson? LugarMaisFrequente, int? DiaDaSemana);

public sealed record MesComValorJson(int Ano, int Mes, decimal Valor);

public sealed record LugarJson(string Descricao, int Vezes, decimal Total);

/// <summary>Tipo é "ForaDoPadrao" ou "PossivelDuplicada". Referencia é o costume da categoria ou o valor da primeira cobrança.</summary>
public sealed record AnomaliaJson(string Tipo, string Chave, DateOnly Data, string Descricao, string Categoria, decimal Valor, decimal Referencia);

/// <summary>Valores aplicados líquidos (sem cotação nem rendimento). Classe é "RendaFixa" ou "RendaVariavel".</summary>
public sealed record CarteiraJson(
    IReadOnlyList<ProdutoJson> Produtos, IReadOnlyList<ClassesNoMesJson> PorMes, IReadOnlyList<ProventoJson> Proventos, decimal TotalDeProventos)
{
    /// <summary>Só na conta, depois de incluir a posição da B3.</summary>
    public ValorDaCarteiraJson? Valor { get; init; }
}

/// <summary>Quanto a carteira valia na data do arquivo da B3.</summary>
public sealed record ValorDaCarteiraJson(DateOnly Data, decimal Total, decimal RendaFixa, decimal RendaVariavel, IReadOnlyList<AtivoJson> Ativos,
    RendimentoDaClasseJson? Rendimento, RendimentoDaClasseJson? RendimentoFixa, RendimentoDaClasseJson? RendimentoVariavel);

/// <summary>SemDados: quantos ativos da B3 ficaram fora da soma por não se saber quanto custaram.</summary>
public sealed record RendimentoDaClasseJson(decimal Aplicado, decimal Ganho, decimal Percentual, int SemDados);

/// <summary>ComProventos soma ao ganho o que o ativo já pagou na conta.</summary>
public sealed record RendimentoJson(decimal Aplicado, decimal Ganho, decimal Percentual, decimal? PrecoMedio, DateOnly? Desde, bool Informado, decimal Proventos, decimal ComProventos);

/// <summary>SoNoExtrato: a B3 não trouxe, então Valor é o que foi aplicado.</summary>
public sealed record AtivoJson(string Nome, string? Codigo, string Classe, decimal? Quantidade, decimal Valor, bool SoNoExtrato,
    string? Titulo = null, DateOnly? Vencimento = null,
    DateOnly? Emissao = null, decimal? Aplicado = null, string? Chave = null, RendimentoJson? Rendimento = null);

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
    SaidasPorMeioJson SaidasPorMeio,
    decimal FaturaPaga);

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
        De(CarteiraDeInvestimentos.De(resumido.Transacoes)),
        Retrospectivas(resumido.Meses, resumido.Transacoes),
        Anomalias(resumido.Transacoes));

    internal static IReadOnlyList<RetrospectivaJson> Retrospectivas(IReadOnlyList<ResumoMensal> meses, IReadOnlyList<TransacaoCategorizada> transacoes) =>
        RetrospectivaDoAno.PorAno(meses, transacoes).Select(r => new RetrospectivaJson(
            r.Ano, r.Meses, r.Entradas, r.Saidas, r.Sobra, r.PercentualGuardado, r.Investido,
            new MesComValorJson(r.MesMaisCaro.Mes.Ano, r.MesMaisCaro.Mes.Mes, r.MesMaisCaro.Valor),
            new MesComValorJson(r.MesMaisEconomico.Mes.Ano, r.MesMaisEconomico.Mes.Mes, r.MesMaisEconomico.Valor),
            r.Categorias.Select(GastoJson.De).ToList(),
            r.MaiorGasto is null ? null : De(r.MaiorGasto),
            r.LugarMaisFrequente is { } l ? new LugarJson(l.Descricao, l.Vezes, l.Total) : null,
            r.DiaDaSemanaQueMaisGasta is { } d ? (int)d : null)).ToList();

    internal static IReadOnlyList<AnomaliaJson> Anomalias(IReadOnlyList<TransacaoCategorizada> transacoes) =>
        Domain.Anomalias.Detectar(transacoes)
            .Select(a => new AnomaliaJson(a.Tipo.ToString(), a.Chave, a.Data, a.Descricao, a.Categoria, a.Valor, a.Referencia)).ToList();

    internal static CarteiraJson De(CarteiraDeInvestimentos c) => new(
        c.Produtos.Select(p => new ProdutoJson(p.Nome, p.Classe.ToString(), p.Aplicado)).ToList(),
        c.PorMes.Select(m => new ClassesNoMesJson(m.Mes.Ano, m.Mes.Mes, m.RendaFixa, m.RendaVariavel)).ToList(),
        c.Proventos.Select(p => new ProventoJson(p.Data, p.Ativo, p.Valor)).ToList(),
        c.TotalDeProventos);

    internal static CarteiraJson De(CarteiraDeInvestimentos carteira, PosicaoComRendimentos? posicao) => De(carteira) with
    {
        Valor = posicao is null ? null : De(ValorDaCarteira.Juntar(posicao.Posicao, carteira), posicao.Rendimentos, carteira.Proventos),
    };

    private static ValorDaCarteiraJson De(ValorDaCarteira v, Rendimentos rendimentos, IReadOnlyList<ProventoRecebido> proventos) => new(
        v.Data, v.Total, v.RendaFixa, v.RendaVariavel,
        [
            .. v.Ativos.Select(a => De(a) with { Rendimento = De(a, rendimentos, proventos) }),
            .. v.SoNoExtrato.Select(p => new AtivoJson(p.Nome, null, p.Classe.ToString(), null, p.Aplicado, true)),
        ],
        DaClasse(v.Ativos, rendimentos),
        DaClasse(v.Ativos.Where(a => a.Classe == ClasseDeInvestimento.RendaFixa).ToList(), rendimentos),
        DaClasse(v.Ativos.Where(a => a.Classe == ClasseDeInvestimento.RendaVariavel).ToList(), rendimentos));

    private static RendimentoDaClasseJson? DaClasse(IReadOnlyList<AtivoNaB3> ativos, Rendimentos rendimentos) =>
        rendimentos.Da(ativos.Select(a => a.Chave).ToList()) is { } r
            ? new RendimentoDaClasseJson(r.Aplicado, r.Ganho, r.Percentual, ativos.Count(a => !rendimentos.PorAtivo.ContainsKey(a.Chave)))
            : null;

    private static RendimentoJson? De(AtivoNaB3 ativo, Rendimentos rendimentos, IReadOnlyList<ProventoRecebido> proventos)
    {
        if (!rendimentos.PorAtivo.TryGetValue(ativo.Chave, out var r))
        {
            return null;
        }

        var pagos = proventos.Where(p => p.Ativo == ativo.Codigo).Sum(p => p.Valor);
        return new RendimentoJson(r.Aplicado, r.Ganho, r.Percentual, r.PrecoMedio(ativo), r.Desde, r.Informado, pagos, r.Ganho + pagos);
    }

    internal static AtivoJson De(AtivoNaB3 a) => new(a.Nome, a.Codigo, a.Classe.ToString(), a.Quantidade, a.Valor, false, a.Titulo, a.Vencimento, a.Emissao, a.Aplicado, a.Chave);

    internal static MesJson De(ResumoMensal m) => new(
        m.Mes.Ano, m.Mes.Mes, m.Entradas, m.Saidas, m.Resultado,
        m.InvestimentosETransferencias, m.SaldoInicial, m.SaldoFinal,
        m.GastosPorCategoria.Select(GastoJson.De).ToList(),
        new InvestimentosJson(m.Investimentos.Aplicado, m.Investimentos.Resgatado, m.Investimentos.AplicadoAcumulado),
        m.Emprestimos,
        new SaidasPorMeioJson(m.SaidasPorMeio.NaConta, m.SaidasPorMeio.NoCartao, m.SaidasPorMeio.AConfirmar),
        m.FaturaPaga);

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
