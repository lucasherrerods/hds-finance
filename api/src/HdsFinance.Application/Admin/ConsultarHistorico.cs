using HdsFinance.Application.Extratos;
using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

public sealed record HistoricoConsultado(
    IReadOnlyList<ResumoMensal> Meses,
    PainelDoMes? Painel,
    IReadOnlyList<TransacaoCategorizada> Transacoes,
    SaldoDaConta? Saldo = null,
    IReadOnlyList<FaturaDoHistorico>? Faturas = null)
{
    public IReadOnlyList<FaturaDoHistorico> Faturas { get; init; } = Faturas ?? [];

    /// <summary>O saldo de cada conta importada, o Inter primeiro.</summary>
    public IReadOnlyList<SaldoDoBanco> Saldos { get; init; } = [];

    /// <summary>Do mês mais recente, só dos grupos com limite.</summary>
    public IReadOnlyList<OrcamentoDoGrupo> Orcamento { get; init; } = [];

    public OrcamentoDoGrupo? OrcamentoTotal { get; init; }

    /// <summary>O gasto no cartão no mês mais recente contra o limite que a pessoa definiu.</summary>
    public OrcamentoDoGrupo? LimiteDoCartao { get; init; }

    /// <summary>Situação de cada recorrente no mês mais recente.</summary>
    public IReadOnlyList<Recorrente> Recorrentes { get; init; } = [];

    /// <summary>Só quando o mês mais recente é o de hoje.</summary>
    public ProjecaoDoMes? Projecao { get; init; }

    /// <summary>Junto com a projeção: a semana e a comparação com o mês passado, para o widget.</summary>
    public RitmoDosGastos? Ritmo { get; init; }
}

/// <summary>O que o painel da área admin mostra: todos os meses guardados, o painel do mais recente, as transações e o saldo da conta.</summary>
public sealed class ConsultarHistorico(
    IRepositorioDeTransacoes transacoes,
    FecharMes fechar,
    IRegistroDoAdmin registro,
    IRepositorioDeOrcamentos orcamentos,
    TimeProvider tempo,
    Categorizador? categorizador = null,
    IRepositorioDeRecorrentes? definicoes = null)
{
    public async Task<HistoricoConsultado> ExecutarAsync(CancellationToken cancelamento = default)
    {
        var meses = await fechar.MesesAsync(cancelamento);
        if (meses.Count == 0)
        {
            return new HistoricoConsultado([], null, []);
        }

        var regras = categorizador ?? Categorizador.Padrao;
        var guardadas = await transacoes.ListarAsync(cancelamento);
        var todas = FecharMes.Preparar(guardadas);
        var cobertura = await registro.CoberturaAsync(cancelamento: cancelamento);
        var maisRecente = meses[^1].Mes;
        var hoje = DateOnly.FromDateTime(tempo.GetLocalNow().DateTime);
        var definidas = definicoes is null ? [] : await definicoes.ListarAsync(cancelamento);
        var recorrentes = Recorrentes.Detectar(todas, regras, maisRecente, definidas);
        var limites = await orcamentos.ListarAsync(cancelamento);
        var orcamento = Orcamento.Acompanhar(limites, todas, regras, maisRecente);
        return new HistoricoConsultado(
            meses,
            PainelDoMes.Montar(todas, regras),
            TransacaoCategorizada.Listar(todas, regras),
            SaldoDaConta.Calcular(todas, cobertura.SaldoFinal, cobertura.CobertoAte),
            FaturaDoHistorico.Listar(guardadas, regras))
        {
            Saldos = await SaldosAsync(todas, cancelamento),
            Orcamento = orcamento,
            OrcamentoTotal = Orcamento.Somar(orcamento),
            LimiteDoCartao = Orcamento.DoCartao(limites, meses[^1].SaidasPorMeio),
            Recorrentes = recorrentes,
            Projecao = maisRecente.Contem(hoje) ? ProjecaoDoMes.Calcular(todas, recorrentes, hoje) : null,
            Ritmo = maisRecente.Contem(hoje) ? RitmoDosGastos.Calcular(todas, hoje) : null,
        };
    }

    private async Task<IReadOnlyList<SaldoDoBanco>> SaldosAsync(IReadOnlyList<Transacao> todas, CancellationToken cancelamento)
    {
        var saldos = new List<SaldoDoBanco>();
        foreach (var banco in todas.Select(t => t.Banco).Distinct().Order())
        {
            var cobertura = await registro.CoberturaAsync(banco, cancelamento);
            if (SaldoDaConta.Calcular(todas, cobertura.SaldoFinal, cobertura.CobertoAte, banco) is { } saldo)
            {
                saldos.Add(new SaldoDoBanco(banco, saldo));
            }
        }

        return saldos;
    }
}

public sealed record SaldoDoBanco(Banco Banco, SaldoDaConta Saldo);
