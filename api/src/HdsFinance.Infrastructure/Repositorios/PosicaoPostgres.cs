using HdsFinance.Application.Admin;
using HdsFinance.Domain;
using Microsoft.EntityFrameworkCore;

namespace HdsFinance.Infrastructure.Repositorios;

public sealed class PosicaoPostgres(BancoDoAdmin banco) : IRepositorioDePosicao
{
    public async Task<PosicaoNaB3?> ObterAsync(CancellationToken cancelamento = default)
    {
        var salvos = await banco.AtivosNaB3.AsNoTracking().OrderBy(a => a.Id).ToListAsync(cancelamento);
        return salvos.Count == 0
            ? null
            : new PosicaoNaB3(salvos[0].Data, salvos.Select(a => new AtivoNaB3(a.Nome, a.Codigo, a.Classe, a.Quantidade, a.Valor, a.Titulo, a.Vencimento)).ToList());
    }

    public async Task SubstituirAsync(PosicaoNaB3 posicao, CancellationToken cancelamento = default)
    {
        await using var transacao = await banco.Database.BeginTransactionAsync(cancelamento);
        await banco.AtivosNaB3.ExecuteDeleteAsync(cancelamento);
        banco.AtivosNaB3.AddRange(posicao.Ativos.Select(a => new AtivoNaB3Salvo
        {
            Data = posicao.Data,
            Nome = a.Nome,
            Codigo = a.Codigo,
            Classe = a.Classe,
            Quantidade = a.Quantidade,
            Valor = a.Valor,
            Titulo = a.Titulo,
            Vencimento = a.Vencimento,
        }));
        await banco.SaveChangesAsync(cancelamento);
        await transacao.CommitAsync(cancelamento);
    }

    public async Task<bool> RemoverAsync(CancellationToken cancelamento = default) =>
        await banco.AtivosNaB3.ExecuteDeleteAsync(cancelamento) > 0;
}
