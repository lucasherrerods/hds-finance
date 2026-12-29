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
            : new PosicaoNaB3(salvos[0].Data, salvos.Select(a => new AtivoNaB3(a.Nome, a.Codigo, a.Classe, a.Quantidade, a.Valor, a.Titulo, a.Vencimento) { Emissao = a.Emissao, Aplicado = a.Aplicado }).ToList());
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
            Emissao = a.Emissao,
            Aplicado = a.Aplicado,
        }));
        await banco.SaveChangesAsync(cancelamento);
        await transacao.CommitAsync(cancelamento);
    }

    public async Task<bool> RemoverAsync(CancellationToken cancelamento = default)
    {
        await using var transacao = await banco.Database.BeginTransactionAsync(cancelamento);
        await banco.Negociacoes.ExecuteDeleteAsync(cancelamento);
        await banco.CustosInformados.ExecuteDeleteAsync(cancelamento);
        var havia = await banco.AtivosNaB3.ExecuteDeleteAsync(cancelamento) > 0;
        await transacao.CommitAsync(cancelamento);
        return havia;
    }

    public async Task<CustosDaCarteira> CustosAsync(CancellationToken cancelamento = default) => new(
        (await banco.Negociacoes.AsNoTracking().OrderBy(n => n.Id).ToListAsync(cancelamento))
            .Select(n => new NegociacaoNaB3(n.Data, n.Codigo, n.Quantidade, n.Preco)).ToList(),
        await banco.CustosInformados.AsNoTracking().ToDictionaryAsync(c => c.Chave, c => c.Valor, cancelamento));

    public async Task IncluirNegociacoesAsync(IReadOnlyList<NegociacaoNaB3> negociacoes, CancellationToken cancelamento = default)
    {
        var (de, ate) = (negociacoes.Min(n => n.Data), negociacoes.Max(n => n.Data));
        await using var transacao = await banco.Database.BeginTransactionAsync(cancelamento);
        await banco.Negociacoes.Where(n => n.Data >= de && n.Data <= ate).ExecuteDeleteAsync(cancelamento);
        banco.Negociacoes.AddRange(negociacoes.Select(n => new NegociacaoSalva { Data = n.Data, Codigo = n.Codigo, Quantidade = n.Quantidade, Preco = n.Preco }));
        await banco.SaveChangesAsync(cancelamento);
        await transacao.CommitAsync(cancelamento);
    }

    public async Task InformarCustoAsync(string chave, decimal? valor, CancellationToken cancelamento = default)
    {
        var salvo = await banco.CustosInformados.FirstOrDefaultAsync(c => c.Chave == chave, cancelamento);
        if (valor is not { } informado)
        {
            if (salvo is not null)
            {
                banco.CustosInformados.Remove(salvo);
            }
        }
        else if (salvo is not null)
        {
            salvo.Valor = informado;
        }
        else
        {
            banco.CustosInformados.Add(new CustoInformado { Chave = chave, Valor = informado });
        }

        await banco.SaveChangesAsync(cancelamento);
    }
}
