using HdsFinance.Application.Admin;
using HdsFinance.Domain;
using Microsoft.EntityFrameworkCore;

namespace HdsFinance.Infrastructure.Repositorios;

public sealed class ObjetivosPostgres(BancoDoAdmin banco) : IRepositorioDeObjetivos
{
    public async Task<IReadOnlyList<Objetivo>> ListarAsync(CancellationToken cancelamento = default) =>
        (await banco.Objetivos.AsNoTracking().OrderBy(o => o.Id).ToListAsync(cancelamento))
            .Select(o => new Objetivo(o.Id, o.Nome, o.Meta, o.Guardado, o.Prazo, o.PorMes, o.Tipo)
            {
                Titulos = o.Titulos,
                PercentualDaRendaFixa = o.PercentualDaRendaFixa,
                Links = o.Links,
            })
            .ToList();

    public async Task AdicionarAsync(Objetivo objetivo, CancellationToken cancelamento = default)
    {
        var salvo = new ObjetivoSalvo { Nome = objetivo.Nome };
        Copiar(objetivo, salvo);
        banco.Objetivos.Add(salvo);
        await banco.SaveChangesAsync(cancelamento);
    }

    public async Task<bool> AtualizarAsync(Objetivo objetivo, CancellationToken cancelamento = default)
    {
        if (await banco.Objetivos.FirstOrDefaultAsync(o => o.Id == objetivo.Id, cancelamento) is not { } salvo)
        {
            return false;
        }

        Copiar(objetivo, salvo);
        await banco.SaveChangesAsync(cancelamento);
        return true;
    }

    public async Task<bool> RemoverAsync(int id, CancellationToken cancelamento = default) =>
        await banco.Objetivos.Where(o => o.Id == id).ExecuteDeleteAsync(cancelamento) > 0;

    private static void Copiar(Objetivo de, ObjetivoSalvo para)
    {
        para.Nome = de.Nome;
        para.Meta = de.Meta;
        para.Guardado = de.Guardado;
        para.Prazo = de.Prazo;
        para.PorMes = de.PorMes;
        para.Tipo = de.Tipo;
        para.Titulos = de.Titulos;
        para.PercentualDaRendaFixa = de.PercentualDaRendaFixa;
        para.Links = de.Links;
    }
}
