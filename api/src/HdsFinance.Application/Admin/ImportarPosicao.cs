using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

public abstract record ResultadoDaLeituraDePosicao
{
    /// <summary>
    /// Data é a do nome do arquivo, quando ele a tem. SemValor conta os ativos que a B3 exportou sem valor,
    /// e AbasNaoLidas são as que têm produtos num formato desconhecido.
    /// </summary>
    public sealed record Lida(DateOnly? Data, IReadOnlyList<AtivoNaB3> Ativos, int SemValor, IReadOnlyList<string> AbasNaoLidas)
        : ResultadoDaLeituraDePosicao;

    /// <summary>O outro Excel da mesma área: as compras e vendas na bolsa.</summary>
    public sealed record Negociacoes(IReadOnlyList<NegociacaoNaB3> Lista) : ResultadoDaLeituraDePosicao;

    /// <summary>O motivo nunca traz trecho do arquivo.</summary>
    public sealed record Invalida(string Motivo) : ResultadoDaLeituraDePosicao;
}

/// <summary>Porta: lê em memória o Excel de posição ou de negociação da Área do Investidor da B3.</summary>
public interface ILeitorDePosicao
{
    ResultadoDaLeituraDePosicao Ler(byte[] conteudo, string nomeDoArquivo);
}

/// <summary>Porta: a última posição da conta, que só existe uma por vez, e o que diz quanto ela custou.</summary>
public interface IRepositorioDePosicao
{
    Task<PosicaoNaB3?> ObterAsync(CancellationToken cancelamento = default);

    Task SubstituirAsync(PosicaoNaB3 posicao, CancellationToken cancelamento = default);

    /// <summary>Apaga também as negociações e os valores informados.</summary>
    Task<bool> RemoverAsync(CancellationToken cancelamento = default);

    Task<CustosDaCarteira> CustosAsync(CancellationToken cancelamento = default);

    /// <summary>O arquivo traz tudo do período dele, então troca o que havia entre a primeira e a última data.</summary>
    Task IncluirNegociacoesAsync(IReadOnlyList<NegociacaoNaB3> negociacoes, CancellationToken cancelamento = default);

    /// <summary>Sem valor, volta a valer o que os arquivos dizem.</summary>
    Task InformarCustoAsync(string chave, decimal? valor, CancellationToken cancelamento = default);
}

public abstract record ResultadoDaPosicao
{
    public sealed record NegociacoesIncluidas(DateOnly De, DateOnly Ate, int Negociacoes) : ResultadoDaPosicao;

    public sealed record Importada(DateOnly Data, int Ativos, int SemValor, IReadOnlyList<string> AbasNaoLidas) : ResultadoDaPosicao;

    public sealed record Invalida(string Motivo) : ResultadoDaPosicao;
}

/// <summary>Troca a posição guardada pela do arquivo. Um arquivo mais antigo não passa por cima de um mais novo.</summary>
public sealed class ImportarPosicao(ILeitorDePosicao leitor, IRepositorioDePosicao repositorio, TimeProvider tempo)
{
    public const string SemAtivos = "O arquivo não tem nenhum ativo com valor.";
    public const string SemNegociacoes = "O arquivo não tem nenhuma compra ou venda.";
    public const string MaisAntiga = "Já existe uma posição mais nova guardada. Para usar esta, apague a atual em Investimentos.";

    public async Task<ResultadoDaPosicao> ExecutarAsync(byte[] conteudo, string nomeDoArquivo, CancellationToken cancelamento = default)
    {
        var leitura = leitor.Ler(conteudo, nomeDoArquivo);
        if (leitura is ResultadoDaLeituraDePosicao.Negociacoes { Lista: var lista })
        {
            if (lista.Count == 0)
            {
                return new ResultadoDaPosicao.Invalida(SemNegociacoes);
            }

            await repositorio.IncluirNegociacoesAsync(lista, cancelamento);
            return new ResultadoDaPosicao.NegociacoesIncluidas(lista.Min(n => n.Data), lista.Max(n => n.Data), lista.Count);
        }

        if (leitura is not ResultadoDaLeituraDePosicao.Lida lida)
        {
            return new ResultadoDaPosicao.Invalida(((ResultadoDaLeituraDePosicao.Invalida)leitura).Motivo);
        }

        if (lida.Ativos.Count == 0)
        {
            return new ResultadoDaPosicao.Invalida(SemAtivos);
        }

        var hoje = DateOnly.FromDateTime(tempo.GetLocalNow().DateTime);
        var data = lida.Data is { } informada && informada <= hoje ? informada : hoje;
        if (await repositorio.ObterAsync(cancelamento) is { } atual && atual.Data > data)
        {
            return new ResultadoDaPosicao.Invalida(MaisAntiga);
        }

        await repositorio.SubstituirAsync(new PosicaoNaB3(data, lida.Ativos), cancelamento);
        return new ResultadoDaPosicao.Importada(data, lida.Ativos.Count, lida.SemValor, lida.AbasNaoLidas);
    }
}
