using HdsFinance.Application.Acesso;
using Microsoft.EntityFrameworkCore;

namespace HdsFinance.Infrastructure.Repositorios;

/// <summary>As contas ficam fora do filtro por usuário: daqui se descobre quem é o usuário.</summary>
public sealed class UsuariosPostgres(BancoDoAdmin banco, TimeProvider? tempo = null) : IRepositorioDeUsuarios
{
    public async Task<Entrada> EntrarAsync(IdentidadeDoGoogle identidade, CancellationToken cancelamento = default)
    {
        var salvo = await banco.Usuarios.FirstOrDefaultAsync(u => u.GoogleId == identidade.Sub, cancelamento);
        var novo = salvo is null;
        if (salvo is null)
        {
            salvo = new UsuarioSalvo
            {
                Id = Guid.NewGuid(),
                GoogleId = identidade.Sub,
                Email = string.Empty,
                Nome = string.Empty,
                CriadoEm = (tempo ?? TimeProvider.System).GetUtcNow(),
            };
            banco.Usuarios.Add(salvo);
        }

        salvo.Email = Normalizar(identidade.Email);
        salvo.Nome = identidade.Nome;
        salvo.Foto = identidade.Foto;
        await banco.SaveChangesAsync(cancelamento);
        return new Entrada(Para(salvo), novo);
    }

    public async Task<Usuario?> ObterAsync(Guid id, CancellationToken cancelamento = default) =>
        await banco.Usuarios.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id, cancelamento) is { } salvo ? Para(salvo) : null;

    public async Task<Usuario?> PorEmailAsync(string email, CancellationToken cancelamento = default)
    {
        var procurado = Normalizar(email);
        return await banco.Usuarios.AsNoTracking().OrderBy(u => u.CriadoEm).FirstOrDefaultAsync(u => u.Email == procurado, cancelamento) is { } salvo
            ? Para(salvo)
            : null;
    }

    public async Task<IReadOnlyList<Guid>> ComAparelhosAsync(CancellationToken cancelamento = default) =>
        await banco.Aparelhos.IgnoreQueryFilters().Select(a => a.UsuarioId).Distinct().ToListAsync(cancelamento);

    public async Task AdotarDadosSemDonoAsync(Guid id, CancellationToken cancelamento = default)
    {
        await using var transacao = await banco.Database.BeginTransactionAsync(cancelamento);
        await Mudar<TransacaoSalva>(Guid.Empty, id, cancelamento);
        await Mudar<ExtratoImportado>(Guid.Empty, id, cancelamento);
        await Mudar<MesEnviado>(Guid.Empty, id, cancelamento);
        await Mudar<CategoriaAprendidaSalva>(Guid.Empty, id, cancelamento);
        await Mudar<OrcamentoSalvo>(Guid.Empty, id, cancelamento);
        await Mudar<RecorrenteSalvo>(Guid.Empty, id, cancelamento);
        await Mudar<TokenDoAtalhoSalvo>(Guid.Empty, id, cancelamento);
        await Mudar<AparelhoDaConta>(Guid.Empty, id, cancelamento);
        await Mudar<AvisoDesligado>(Guid.Empty, id, cancelamento);
        await Mudar<AvisoEnviadoSalvo>(Guid.Empty, id, cancelamento);
        await Mudar<SincronizacaoDoBanco>(Guid.Empty, id, cancelamento);
        await Mudar<ObjetivoSalvo>(Guid.Empty, id, cancelamento);
        await Mudar<AtivoNaB3Salvo>(Guid.Empty, id, cancelamento);
        await Mudar<NegociacaoSalva>(Guid.Empty, id, cancelamento);
        await Mudar<CustoInformado>(Guid.Empty, id, cancelamento);
        await Mudar<AporteConfigurado>(Guid.Empty, id, cancelamento);
        await Mudar<PlanoDeAporteSalvo>(Guid.Empty, id, cancelamento);
        await Mudar<PreferenciaSalva>(Guid.Empty, id, cancelamento);
        await transacao.CommitAsync(cancelamento);
    }

    public async Task ApagarAsync(Guid id, CancellationToken cancelamento = default)
    {
        await using var transacao = await banco.Database.BeginTransactionAsync(cancelamento);
        await Apagar<TransacaoSalva>(id, cancelamento);
        await Apagar<ExtratoImportado>(id, cancelamento);
        await Apagar<MesEnviado>(id, cancelamento);
        await Apagar<CategoriaAprendidaSalva>(id, cancelamento);
        await Apagar<OrcamentoSalvo>(id, cancelamento);
        await Apagar<RecorrenteSalvo>(id, cancelamento);
        await Apagar<TokenDoAtalhoSalvo>(id, cancelamento);
        await Apagar<AparelhoDaConta>(id, cancelamento);
        await Apagar<AvisoDesligado>(id, cancelamento);
        await Apagar<AvisoEnviadoSalvo>(id, cancelamento);
        await Apagar<SincronizacaoDoBanco>(id, cancelamento);
        await Apagar<ObjetivoSalvo>(id, cancelamento);
        await Apagar<AtivoNaB3Salvo>(id, cancelamento);
        await Apagar<NegociacaoSalva>(id, cancelamento);
        await Apagar<CustoInformado>(id, cancelamento);
        await Apagar<AporteConfigurado>(id, cancelamento);
        await Apagar<PlanoDeAporteSalvo>(id, cancelamento);
        await Apagar<PreferenciaSalva>(id, cancelamento);
        await banco.Usuarios.Where(u => u.Id == id).ExecuteDeleteAsync(cancelamento);
        await transacao.CommitAsync(cancelamento);
    }

    private Task<int> Mudar<T>(Guid de, Guid para, CancellationToken cancelamento)
        where T : class, IDoUsuario =>
        banco.Set<T>().IgnoreQueryFilters().Where(x => x.UsuarioId == de)
            .ExecuteUpdateAsync(x => x.SetProperty(y => y.UsuarioId, para), cancelamento);

    private Task<int> Apagar<T>(Guid id, CancellationToken cancelamento)
        where T : class, IDoUsuario =>
        banco.Set<T>().IgnoreQueryFilters().Where(x => x.UsuarioId == id).ExecuteDeleteAsync(cancelamento);

    private static string Normalizar(string email) => email.Trim().ToLowerInvariant();

    private static Usuario Para(UsuarioSalvo salvo) => new(salvo.Id, salvo.Email, salvo.Nome, salvo.Foto, salvo.CriadoEm);
}
