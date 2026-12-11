using HdsFinance.Application.Admin;
using Microsoft.EntityFrameworkCore;

namespace HdsFinance.Infrastructure.Repositorios;

public sealed class AvisosDesligadosPostgres(BancoDoAdmin banco) : IRepositorioDeAvisosDesligados
{
    public async Task<IReadOnlyList<TipoDeAviso>> ListarAsync(CancellationToken cancelamento = default) =>
        await banco.AvisosDesligados.AsNoTracking().Select(a => a.Tipo).ToListAsync(cancelamento);

    public async Task DefinirAsync(TipoDeAviso tipo, bool ligado, CancellationToken cancelamento = default)
    {
        var salvo = await banco.AvisosDesligados.FirstOrDefaultAsync(a => a.Tipo == tipo, cancelamento);
        if (ligado && salvo is not null)
        {
            banco.AvisosDesligados.Remove(salvo);
        }
        else if (!ligado && salvo is null)
        {
            banco.AvisosDesligados.Add(new AvisoDesligado { Tipo = tipo });
        }

        await banco.SaveChangesAsync(cancelamento);
    }
}
