using HdsFinance.Application.Admin;
using Microsoft.EntityFrameworkCore;

namespace HdsFinance.Infrastructure.Repositorios;

public sealed class AportesPostgres(BancoDoAdmin banco) : IRepositorioDeAportes
{
    public async Task<ConfiguracaoDoAporte> ConfiguracaoAsync(CancellationToken cancelamento = default) =>
        await banco.AportesConfigurados.AsNoTracking().FirstOrDefaultAsync(cancelamento) is { } salva
            ? new ConfiguracaoDoAporte(salva.Percentual, salva.Metas)
            : new ConfiguracaoDoAporte();

    public async Task ConfigurarAsync(ConfiguracaoDoAporte configuracao, CancellationToken cancelamento = default)
    {
        var salva = await banco.AportesConfigurados.FirstOrDefaultAsync(cancelamento);
        if (salva is null)
        {
            salva = new AporteConfigurado();
            banco.AportesConfigurados.Add(salva);
        }

        salva.Percentual = configuracao.Percentual;
        salva.Metas = configuracao.Metas;
        await banco.SaveChangesAsync(cancelamento);
    }

    public async Task<IReadOnlyList<PlanoDeAporte>> PlanosAsync(CancellationToken cancelamento = default) =>
        (await banco.PlanosDeAporte.AsNoTracking().OrderByDescending(p => p.Id).ToListAsync(cancelamento))
            .Select(p => new PlanoDeAporte(p.Id, p.Data, p.Aporte, p.Motivo, p.Itens)).ToList();

    public async Task GuardarPlanoAsync(PlanoDeAporte plano, CancellationToken cancelamento = default)
    {
        banco.PlanosDeAporte.Add(new PlanoDeAporteSalvo { Data = plano.Data, Aporte = plano.Aporte, Motivo = plano.Motivo, Itens = plano.Itens });
        await banco.SaveChangesAsync(cancelamento);
    }

    public async Task<bool> ApagarPlanoAsync(int id, CancellationToken cancelamento = default) =>
        await banco.PlanosDeAporte.Where(p => p.Id == id).ExecuteDeleteAsync(cancelamento) > 0;
}
