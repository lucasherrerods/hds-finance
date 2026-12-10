using HdsFinance.Application.Admin;
using Microsoft.EntityFrameworkCore;

namespace HdsFinance.Infrastructure.Repositorios;

public sealed class AparelhosPostgres(BancoDoAdmin banco) : IRepositorioDeAparelhos
{
    public async Task<IReadOnlyList<AparelhoSalvo>> ListarAsync(CancellationToken cancelamento = default) =>
        (await banco.Aparelhos.AsNoTracking().OrderBy(a => a.CriadoEm).ToListAsync(cancelamento))
            .Select(a => new AparelhoSalvo(new Aparelho(a.Endereco, a.ChavePublica, a.Segredo), a.CriadoEm))
            .ToList();

    public async Task GuardarAsync(Aparelho aparelho, DateTimeOffset em, CancellationToken cancelamento = default)
    {
        if (await banco.Aparelhos.FirstOrDefaultAsync(a => a.Endereco == aparelho.Endereco, cancelamento) is { } salvo)
        {
            salvo.ChavePublica = aparelho.ChavePublica;
            salvo.Segredo = aparelho.Segredo;
        }
        else
        {
            banco.Aparelhos.Add(new AparelhoDaConta
            {
                Endereco = aparelho.Endereco,
                ChavePublica = aparelho.ChavePublica,
                Segredo = aparelho.Segredo,
                CriadoEm = em,
            });
        }

        await banco.SaveChangesAsync(cancelamento);
    }

    public Task RemoverAsync(string endereco, CancellationToken cancelamento = default) =>
        banco.Aparelhos.Where(a => a.Endereco == endereco).ExecuteDeleteAsync(cancelamento);
}
