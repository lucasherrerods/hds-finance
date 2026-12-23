using HdsFinance.Application.Acesso;
using HdsFinance.Application.Extratos;
using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

public sealed record ResultadoDoProcessamento(ResultadoDaImportacao Importacao, ResultadoDoFechamento? Fechamento);

/// <summary>O que acontece quando a conta inclui um extrato: importa, anota a cobertura e fecha o mês, se ele ficou completo.</summary>
public sealed class ProcessarExtratoRecebido(
    ImportarExtrato importar, IRegistroDoAdmin registro, FecharMes fecharMes, UsuarioAtual? usuario = null, AvisosDaConta? avisos = null)
{
    public async Task<ResultadoDoProcessamento> ExecutarAsync(
        Stream conteudo, FormatoDeExtrato formato, CancellationToken cancelamento = default, bool fechar = true)
    {
        var importacao = await importar.ExecutarAsync(conteudo, formato, cancelamento);
        if (importacao is not ResultadoDaImportacao.Importado importado)
        {
            return new ResultadoDoProcessamento(importacao, null);
        }

        // Cada banco guarda o próprio saldo; cobertura do histórico e fechamento são só do Inter.
        await registro.RegistrarExtratoAsync(importado.CobertoAte, importado.SaldoFinal, importado.Banco, cancelamento);
        if (importado.Banco != Banco.Inter)
        {
            return new ResultadoDoProcessamento(importacao, null);
        }

        // Num lote, só o último arquivo fecha: senão cada extrato mandaria o seu e-mail. E o e-mail é só do dono.
        var recebeEmail = usuario?.RecebeEmail ?? true;
        var fechamento = fechar && recebeEmail ? await fecharMes.EnviarUltimoCompletoAsync(cancelamento) : null;
        if (fechar && avisos is not null)
        {
            await avisos.FechamentoAsync(fechamento, recebeEmail, cancelamento);
        }

        return new ResultadoDoProcessamento(importacao, fechamento);
    }
}
