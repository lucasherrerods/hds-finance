using HdsFinance.Application.Admin;
using Microsoft.EntityFrameworkCore;

namespace HdsFinance.Infrastructure.Repositorios;

public sealed class SincronizacaoPostgres(BancoDoAdmin banco) : IRepositorioDoBanco
{
    public async Task<EstadoDoBanco?> ObterAsync(CancellationToken cancelamento = default) =>
        await banco.Sincronizacoes.AsNoTracking().FirstOrDefaultAsync(cancelamento) is { } s
            ? new EstadoDoBanco(s.Inicio, s.TentativaEm, s.SucessoEm, s.Ate, s.BancoLidoEm, s.VenceEm, s.Problema, s.FaturaQueNaoFechou)
            : null;

    public async Task GuardarAsync(EstadoDoBanco estado, CancellationToken cancelamento = default)
    {
        var salva = await banco.Sincronizacoes.FirstOrDefaultAsync(cancelamento);
        if (salva is null)
        {
            salva = new SincronizacaoDoBanco();
            banco.Sincronizacoes.Add(salva);
        }

        salva.Inicio = estado.Inicio;
        salva.TentativaEm = estado.TentativaEm?.ToUniversalTime();
        salva.SucessoEm = estado.SucessoEm?.ToUniversalTime();
        salva.Ate = estado.Ate;
        salva.BancoLidoEm = estado.BancoLidoEm?.ToUniversalTime();
        salva.VenceEm = estado.VenceEm?.ToUniversalTime();
        salva.Problema = estado.Problema;
        salva.FaturaQueNaoFechou = estado.FaturaQueNaoFechou;
        await banco.SaveChangesAsync(cancelamento);
    }
}
