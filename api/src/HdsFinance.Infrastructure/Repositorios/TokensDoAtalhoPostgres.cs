using HdsFinance.Application.Acesso;
using Microsoft.EntityFrameworkCore;

namespace HdsFinance.Infrastructure.Repositorios;

public sealed class TokensDoAtalhoPostgres(BancoDoAdmin banco) : IRepositorioDeTokens
{
    public async Task<int> CriarAsync(string nome, string resumo, DateTimeOffset em, CancellationToken cancelamento = default)
    {
        var salvo = new TokenDoAtalhoSalvo { Nome = nome, Resumo = resumo, CriadoEm = em };
        banco.TokensDoAtalho.Add(salvo);
        await banco.SaveChangesAsync(cancelamento);
        return salvo.Id;
    }

    public async Task<IReadOnlyList<TokenDoAtalho>> ListarAsync(CancellationToken cancelamento = default) =>
        (await banco.TokensDoAtalho.AsNoTracking().OrderBy(t => t.Id).ToListAsync(cancelamento))
            .Select(t => new TokenDoAtalho(t.Id, t.Nome, t.CriadoEm, t.UsadoEm))
            .ToList();

    public async Task<bool> RevogarAsync(int id, CancellationToken cancelamento = default) =>
        await banco.TokensDoAtalho.Where(t => t.Id == id).ExecuteDeleteAsync(cancelamento) > 0;

    public async Task<bool> UsarAsync(string resumo, DateTimeOffset em, CancellationToken cancelamento = default) =>
        await banco.TokensDoAtalho.Where(t => t.Resumo == resumo)
            .ExecuteUpdateAsync(t => t.SetProperty(x => x.UsadoEm, em), cancelamento) > 0;
}
