using HdsFinance.Application.Acesso;
using HdsFinance.Application.Extratos;
using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

public abstract record ResultadoDaSincronizacao
{
    public sealed record Feita(int Novas) : ResultadoDaSincronizacao;

    /// <summary>Acabou de rodar, ou ainda está rodando.</summary>
    public sealed record MuitoRecente : ResultadoDaSincronizacao;

    /// <summary>Sem as chaves, ou não é a conta do dono.</summary>
    public sealed record Desligada : ResultadoDaSincronizacao;

    public sealed record Falhou(FalhaDoBanco Motivo) : ResultadoDaSincronizacao;
}

/// <summary>
/// Traz da conexão com o banco o que ainda não está no histórico: a conta, as compras do cartão, as faturas que fecham e o valor
/// dos investimentos. Só na conta do dono, porque o serviço é gratuito apenas para a própria conta de quem o contratou.
/// </summary>
public sealed class SincronizarBanco(
    IConexaoComBanco conexao,
    IRepositorioDoBanco estados,
    IRepositorioDeTransacoes transacoes,
    IRegistroDoAdmin registro,
    ImportarFatura faturas,
    IRepositorioDePosicao posicoes,
    ClassificadorDeTipo classificador,
    AvisosDaConta avisos,
    UsuarioAtual usuario,
    TimeProvider tempo)
{
    /// <summary>O agendador chama várias vezes ao dia, e o banco só é lido uma ou duas.</summary>
    public static readonly TimeSpan IntervaloDoAgendador = TimeSpan.FromHours(5);

    private static readonly TimeSpan IntervaloDoBotao = TimeSpan.FromMinutes(2);

    // Para a fatura que fecha depois do início trazer também as compras de antes dele.
    private const int DiasDeUmaFatura = 75;
    private const int DiasSemHistorico = 365;

    public bool Ligada => conexao.Configurada && usuario.Dono;

    public Task<EstadoDoBanco?> EstadoAsync(CancellationToken cancelamento = default) =>
        Ligada ? estados.ObterAsync(cancelamento) : Task.FromResult<EstadoDoBanco?>(null);

    public async Task<ResultadoDaSincronizacao> ExecutarAsync(bool doAgendador, CancellationToken cancelamento = default)
    {
        if (!Ligada)
        {
            return new ResultadoDaSincronizacao.Desligada();
        }

        var agora = tempo.GetUtcNow();
        var estado = await estados.ObterAsync(cancelamento) ?? new EstadoDoBanco(await InicioAsync(cancelamento));
        if (agora - estado.TentativaEm < IntervaloDoBotao || (doAgendador && agora - estado.SucessoEm < IntervaloDoAgendador))
        {
            return new ResultadoDaSincronizacao.MuitoRecente();
        }

        var problemaDeAntes = estado.Problema;
        estado = estado with { TentativaEm = agora };
        await estados.GuardarAsync(estado, cancelamento);

        var leitura = await conexao.LerAsync(estado.Inicio.AddDays(-DiasDeUmaFatura), cancelamento);
        if (leitura is not LeituraDoBanco.Lida lida)
        {
            var motivo = ((LeituraDoBanco.Falhou)leitura).Motivo;
            await estados.GuardarAsync(estado with { Problema = motivo }, cancelamento);
            if (motivo != FalhaDoBanco.ForaDoAr && motivo != problemaDeAntes)
            {
                await avisos.BancoAsync(cancelamento);
            }

            return new ResultadoDaSincronizacao.Falhou(motivo);
        }

        // O dia em que o banco foi lido ainda não acabou: ele vem inteiro na próxima.
        var ate = Dia(lida.Em).AddDays(-1);
        // O cartão vai antes, para o pagamento da fatura achar as compras que ele quitou.
        var (doCartao, naoFechou) = lida.Cartao is { } cartao ? await GuardarCartaoAsync(cartao, estado, cancelamento) : (0, null);
        var daConta = lida.Conta is { } conta ? await GuardarContaAsync(conta, estado, ate, cancelamento) : 0;
        await AtualizarPosicaoAsync(Dia(lida.Em), lida.Investimentos, cancelamento);

        await estados.GuardarAsync(
            estado with
            {
                SucessoEm = agora,
                Ate = estado.Ate > ate ? estado.Ate : ate,
                BancoLidoEm = lida.Em,
                VenceEm = lida.VenceEm,
                Problema = null,
                FaturaQueNaoFechou = naoFechou,
            },
            cancelamento);
        return new ResultadoDaSincronizacao.Feita(doCartao + daConta);
    }

    private async Task<int> GuardarContaAsync(ContaLida conta, EstadoDoBanco estado, DateOnly ate, CancellationToken cancelamento)
    {
        var lidas = conta.Lancamentos
            .Where(l => l.Efetivado && l.Data > estado.Inicio && l.Data <= ate && EhNovidade(l, l.Data, estado))
            .Select(Classificar)
            .ToList();
        var guardadas = await transacoes.ListarAsync(cancelamento);
        var chaves = guardadas.Select(t => t.ChaveDeDeduplicacao).ToHashSet();
        var novas = LancamentoDoBanco.SemRepetir(guardadas, lidas.Where(t => !chaves.Contains(t.ChaveDeDeduplicacao)).ToList())
            .Select(t => LancamentoDoBanco.ReconhecerPagamentoDeFatura(t, guardadas))
            .ToList();
        if (novas.Count > 0)
        {
            await transacoes.AdicionarAsync(novas, cancelamento);
        }

        var cobertura = await registro.CoberturaAsync(cancelamento: cancelamento);
        // O saldo é o de agora: tirar o que já se moveu hoje dá o saldo do fim do último dia inteiro.
        if (conta.Saldo is { } agora && !(cobertura.CobertoAte > ate))
        {
            var saldo = agora - conta.Lancamentos.Where(l => l.Efetivado && l.Data > ate).Sum(l => l.Valor);
            if (cobertura.CobertoAte != ate || cobertura.SaldoFinal != saldo)
            {
                await registro.RegistrarExtratoAsync(ate, saldo, cancelamento: cancelamento);
            }
        }

        return novas.Count;
    }

    private async Task<(int Novas, DateOnly? NaoFechou)> GuardarCartaoAsync(CartaoLido cartao, EstadoDoBanco estado, CancellationToken cancelamento)
    {
        var novas = 0;
        DateOnly? naoFechou = null;
        var guardadas = await transacoes.ListarAsync(cancelamento);
        var depoisDe = Fatura.UltimaIncluida(guardadas)?.Vencimento.AddDays(Fatura.FolgaDoVencimento) ?? estado.Inicio;
        foreach (var lida in cartao.Faturas.Where(f => f.Vencimento > depoisDe).OrderBy(f => f.Vencimento))
        {
            var fatura = Fatura.DoBanco(lida.Vencimento, lida.Total, cartao.Lancamentos.Where(l => l.Fatura == lida.Id).Select(Linha).ToList());
            if (await faturas.GuardarAsync(fatura, cancelamento) is ResultadoDaFatura.Importada importada)
            {
                novas += importada.Novas;
            }
            else
            {
                naoFechou ??= lida.Vencimento;
            }
        }

        // O que ainda não entrou numa fatura fechada fica provisório, como o que vem dos prints.
        guardadas = await transacoes.ListarAsync(cancelamento);
        var chaves = guardadas.Select(t => t.ChaveDeDeduplicacao).ToHashSet();
        var desde = Fatura.UltimaIncluida(guardadas)?.UltimaCompra ?? estado.Inicio.AddDays(1);
        var abertas = cartao.Lancamentos
            .Select(l => (Lancamento: l, Linha: Linha(l)))
            .Where(x => x.Linha.DataDaCobranca >= desde && x.Linha.DataDaCobranca <= Dia(tempo.GetUtcNow())
                && EhNovidade(x.Lancamento, x.Linha.DataDaCobranca, estado)
                && !chaves.Contains(FaturaAberta.ChaveDoBanco(x.Lancamento.Id)))
            .Select(x => x.Linha);
        var compras = FaturaAberta.Comparar(guardadas, abertas, () => string.Empty);
        if (compras.Novas.Count > 0)
        {
            await transacoes.AdicionarAsync(
                compras.Novas.Select(t => t with { Categoria = RegistrarLancamentoRapido.CategoriaDaUltimaVez(guardadas, t.Descricao) }).ToList(), cancelamento);
        }

        foreach (var (chave, compra) in compras.DoAtalho)
        {
            await transacoes.DefinirOrigemAsync(chave, compra.IdExterno!, compra.Data, cancelamento);
        }

        return (novas + compras.Novas.Count, naoFechou);
    }

    private async Task AtualizarPosicaoAsync(DateOnly data, IReadOnlyList<AtivoNaB3> investimentos, CancellationToken cancelamento)
    {
        if (investimentos.Count > 0
            && (await posicoes.ObterAsync(cancelamento))?.AtualizadaCom(data, investimentos) is { } atualizada)
        {
            await posicoes.SubstituirAsync(atualizada, cancelamento);
        }
    }

    /// <summary>O que já veio uma vez não volta: assim, a transação que a pessoa apagou continua apagada.</summary>
    private static bool EhNovidade(LancamentoLido lancamento, DateOnly data, EstadoDoBanco estado) =>
        estado.SucessoEm is not { } ultima || lancamento.AtualizadoEm > ultima || data > estado.Ate;

    private Transacao Classificar(LancamentoLido l)
    {
        var transacao = classificador.Classificar(new Transacao(l.Data, l.Valor, l.Descricao, TipoDeTransacao.Comum, LancamentoDoBanco.Chave(l.Id)));
        return l.DeInvestimento ? transacao with { Tipo = TipoDeTransacao.MovimentacaoDeInvestimento } : transacao;
    }

    private static LinhaDaFatura Linha(LancamentoLido l) => new(l.Data, l.Descricao, l.Valor) { IdNoBanco = l.Id };

    private DateOnly Dia(DateTimeOffset momento) => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(momento, tempo.LocalTimeZone).DateTime);

    private async Task<DateOnly> InicioAsync(CancellationToken cancelamento) =>
        (await registro.CoberturaAsync(cancelamento: cancelamento)).CobertoAte ?? Dia(tempo.GetUtcNow()).AddDays(-DiasSemHistorico);
}
