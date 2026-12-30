using HdsFinance.Application.Admin;
using Microsoft.EntityFrameworkCore;

namespace HdsFinance.Infrastructure.Repositorios;

public sealed class AvisosEnviadosPostgres(BancoDoAdmin banco) : IRegistroDeAvisos
{
    public async Task<IReadOnlyList<AvisoEnviado>> ListarAsync(CancellationToken cancelamento = default) =>
        await banco.AvisosEnviados.AsNoTracking().Select(a => new AvisoEnviado(a.Tipo, a.Dia)).ToListAsync(cancelamento);

    public async Task MarcarAsync(AvisoEnviado aviso, CancellationToken cancelamento = default)
    {
        var salvo = await banco.AvisosEnviados.FirstOrDefaultAsync(a => a.Tipo == aviso.Tipo, cancelamento);
        if (salvo is null)
        {
            salvo = new AvisoEnviadoSalvo { Tipo = aviso.Tipo };
            banco.AvisosEnviados.Add(salvo);
        }

        salvo.Dia = aviso.Dia;
        await banco.SaveChangesAsync(cancelamento);
    }
}
