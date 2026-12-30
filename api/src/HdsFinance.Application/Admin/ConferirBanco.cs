using HdsFinance.Application.Extratos;
using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

/// <summary>Só contagens: serve para decidir se a conexão com o banco é confiável antes de ela gravar qualquer coisa.</summary>
public sealed record ConferenciaDoBanco(
    DateTimeOffset LidoEm, int NaConta, int NoPeriodoDosArquivos, int IguaisAosArquivos, int NoCartao, int Faturas, int FaturasQueFecham, int Investimentos, bool? InvestimentosBatem);

/// <summary>Compara o que o banco manda com o que os arquivos já trouxeram. Não grava nada.</summary>
public sealed class ConferirBanco(
    IConexaoComBanco conexao, IRepositorioDeTransacoes transacoes, IRegistroDoAdmin registro, IRepositorioDePosicao posicoes, TimeProvider tempo)
{
    private const int DiasComparados = 90;
    private const int DiasDeUmaFatura = 45;

    public async Task<(ConferenciaDoBanco? Conferencia, FalhaDoBanco? Falha)> ExecutarAsync(CancellationToken cancelamento = default)
    {
        var hoje = DateOnly.FromDateTime(tempo.GetLocalNow().DateTime);
        var desde = hoje.AddDays(-DiasComparados);
        var leitura = await conexao.LerAsync(desde, cancelamento);
        if (leitura is LeituraDoBanco.Falhou falhou)
        {
            return (null, falhou.Motivo);
        }

        var lida = (LeituraDoBanco.Lida)leitura;
        var guardadas = await transacoes.ListarAsync(cancelamento);
        var cobertura = (await registro.CoberturaAsync(cancelamento: cancelamento)).CobertoAte;
        // As pontas do período ficam de fora: um dia de diferença entre os dois lados pareceria erro.
        var daConta = lida.Conta?.Lancamentos.Where(l => l.Efetivado).ToList() ?? [];
        var comparaveis = daConta
            .Where(l => l.Data > desde && l.Data < cobertura)
            .Select(l => new Transacao(l.Data, l.Valor, l.Descricao, TipoDeTransacao.Comum, LancamentoDoBanco.Chave(l.Id)))
            .ToList();
        // As faturas que começaram antes do período lido viriam sem parte das compras.
        var faturas = lida.Cartao?.Faturas.Where(f => f.Vencimento > desde.AddDays(DiasDeUmaFatura)).ToList() ?? [];
        var posicao = lida.Investimentos.Count > 0 ? await posicoes.ObterAsync(cancelamento) : null;
        return (new ConferenciaDoBanco(
            lida.Em,
            daConta.Count,
            comparaveis.Count,
            comparaveis.Count - LancamentoDoBanco.SemRepetir(guardadas, comparaveis).Count,
            lida.Cartao?.Lancamentos.Count ?? 0,
            faturas.Count,
            faturas.Count(f => Fatura.DoBanco(
                f.Vencimento, f.Total, lida.Cartao!.Lancamentos.Where(l => l.Fatura == f.Id).Select(l => new LinhaDaFatura(l.Data, l.Descricao, l.Valor)).ToList()).Confere()),
            lida.Investimentos.Count,
            posicao is null ? null : (posicao with { Data = DateOnly.MinValue }).AtualizadaCom(hoje, lida.Investimentos) is not null), null);
    }
}
