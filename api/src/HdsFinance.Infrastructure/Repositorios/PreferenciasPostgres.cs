using HdsFinance.Application.Assistente;
using Microsoft.EntityFrameworkCore;

namespace HdsFinance.Infrastructure.Repositorios;

public sealed class PreferenciasPostgres(BancoDoAdmin banco) : IRepositorioDePreferencias
{
    public async Task<PreferenciasDaIa> ObterAsync(CancellationToken cancelamento = default) =>
        await banco.Preferencias.AsNoTracking().FirstOrDefaultAsync(cancelamento) is { } salva
            ? new PreferenciasDaIa(salva.SugerirAoImportar, salva.ExplicarAporte)
            : new PreferenciasDaIa();

    public async Task DefinirAsync(PreferenciasDaIa preferencias, CancellationToken cancelamento = default)
    {
        var salva = await banco.Preferencias.FirstOrDefaultAsync(cancelamento);
        if (salva is null)
        {
            salva = new PreferenciaSalva();
            banco.Preferencias.Add(salva);
        }

        salva.SugerirAoImportar = preferencias.SugerirAoImportar;
        salva.ExplicarAporte = preferencias.ExplicarAporte;
        await banco.SaveChangesAsync(cancelamento);
    }
}
