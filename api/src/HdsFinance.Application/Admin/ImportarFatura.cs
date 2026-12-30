using HdsFinance.Application.Extratos;
using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

public abstract record ResultadoDaLeituraDeFatura
{
    public sealed record Lida(Fatura Fatura) : ResultadoDaLeituraDeFatura;

    public sealed record SenhaNecessaria : ResultadoDaLeituraDeFatura;

    /// <summary>O motivo nunca traz trecho do arquivo.</summary>
    public sealed record Invalida(string Motivo) : ResultadoDaLeituraDeFatura;

    /// <summary>O PDF é o extrato da conta, não uma fatura: quem mandou deve incluir como extrato.</summary>
    public sealed record ExtratoDaConta : ResultadoDaLeituraDeFatura;
}

/// <summary>Porta: lê a fatura em memória. A senha só abre o arquivo e não é guardada.</summary>
public interface ILeitorDeFatura
{
    ResultadoDaLeituraDeFatura Ler(byte[] conteudo, string nomeDoArquivo, string? senha);
}

public abstract record ResultadoDaFatura
{
    public sealed record Importada(int Novas, int Duplicadas) : ResultadoDaFatura
    {
        /// <summary>Compras lidas dos prints que esta fatura não confirmou: a pessoa decide se apaga.</summary>
        public IReadOnlyList<Transacao> Sobras { get; init; } = [];
    }

    public sealed record SenhaNecessaria : ResultadoDaFatura;

    public sealed record Invalida(string Motivo) : ResultadoDaFatura;

    public sealed record ExtratoDaConta : ResultadoDaFatura;
}

/// <summary>Guarda as compras da fatura. Se os números não fecharem, nada é gravado.</summary>
public sealed class ImportarFatura(ILeitorDeFatura leitor, IRepositorioDeTransacoes repositorio)
{
    public const string NaoConfere = "Os valores lidos não fecham com o total da fatura, então nada foi gravado.";

    public async Task<ResultadoDaFatura> ExecutarAsync(byte[] conteudo, string nomeDoArquivo, string? senha, CancellationToken cancelamento = default)
    {
        switch (leitor.Ler(conteudo, nomeDoArquivo, senha))
        {
            case ResultadoDaLeituraDeFatura.Lida { Fatura: var fatura }:
                return await GuardarAsync(fatura, cancelamento);
            case ResultadoDaLeituraDeFatura.Invalida invalida:
                return new ResultadoDaFatura.Invalida(invalida.Motivo);
            case ResultadoDaLeituraDeFatura.ExtratoDaConta:
                return new ResultadoDaFatura.ExtratoDaConta();
            default:
                return new ResultadoDaFatura.SenhaNecessaria();
        }
    }

    public async Task<ResultadoDaFatura> GuardarAsync(Fatura fatura, CancellationToken cancelamento = default)
    {
        if (!fatura.Confere())
        {
            return new ResultadoDaFatura.Invalida(NaoConfere);
        }

        var transacoes = fatura.ParaTransacoes();
        // O PDF e a conexão com o banco podem dar vencimentos a poucos dias um do outro para a mesma fatura.
        if (fatura.JaIncluidaComOutroVencimento(await repositorio.ListarAsync(cancelamento) ?? []))
        {
            return new ResultadoDaFatura.Importada(0, transacoes.Count(t => t.Tipo == TipoDeTransacao.CompraNoCartao));
        }

        var existentes = await repositorio.ChavesExistentesAsync(transacoes.Select(t => t.ChaveDeDeduplicacao), cancelamento);
        var novas = transacoes.Where(t => !existentes.Contains(t.ChaveDeDeduplicacao)).ToList();
        if (novas.Count > 0)
        {
            await repositorio.AdicionarAsync(novas, cancelamento);
        }

        // As marcas de pagamento não são compras, então ficam fora da contagem.
        var compras = transacoes.Count(t => t.Tipo == TipoDeTransacao.CompraNoCartao);
        var comprasNovas = novas.Count(t => t.Tipo == TipoDeTransacao.CompraNoCartao);
        return new ResultadoDaFatura.Importada(comprasNovas, compras - comprasNovas)
        {
            Sobras = FaturaAberta.Sobras(await repositorio.ListarAsync(cancelamento), fatura),
        };
    }
}
