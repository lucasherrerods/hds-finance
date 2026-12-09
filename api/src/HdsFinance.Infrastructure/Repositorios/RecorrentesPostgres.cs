using HdsFinance.Application.Admin;
using HdsFinance.Domain;
using Microsoft.EntityFrameworkCore;

namespace HdsFinance.Infrastructure.Repositorios;

public sealed class RecorrentesPostgres(BancoDoAdmin banco) : IRepositorioDeRecorrentes
{
    public async Task<IReadOnlyList<RecorrenteDefinida>> ListarAsync(CancellationToken cancelamento = default) =>
        await banco.Recorrentes.AsNoTracking()
            .Select(r => new RecorrenteDefinida(r.Descricao, r.Ignorada, r.Valor, r.Dia))
            .ToListAsync(cancelamento);

    public async Task DefinirAsync(RecorrenteDefinida definida, CancellationToken cancelamento = default)
    {
        var salvo = await banco.Recorrentes.FirstOrDefaultAsync(r => r.Chave == definida.Chave, cancelamento);
        if (salvo is null)
        {
            salvo = new RecorrenteSalvo { Chave = definida.Chave, Descricao = definida.Descricao };
            banco.Recorrentes.Add(salvo);
        }

        salvo.Descricao = definida.Descricao;
        salvo.Ignorada = definida.Ignorada;
        salvo.Valor = definida.Valor;
        salvo.Dia = definida.Dia;
        await banco.SaveChangesAsync(cancelamento);
    }

    public async Task<bool> RemoverAsync(string chave, CancellationToken cancelamento = default) =>
        await banco.Recorrentes.Where(r => r.Chave == chave).ExecuteDeleteAsync(cancelamento) > 0;
}
