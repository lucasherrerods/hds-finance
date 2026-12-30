using System.Text.Json;
using HdsFinance.Application.Acesso;
using HdsFinance.Application.Admin;
using HdsFinance.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace HdsFinance.Infrastructure.Repositorios;

/// <summary>Linha que pertence a um usuário. Guid.Empty é o dado de antes das contas, até o dono entrar.</summary>
public interface IDoUsuario
{
    Guid UsuarioId { get; set; }
}

public sealed class UsuarioSalvo
{
    public Guid Id { get; set; }

    public required string GoogleId { get; set; }

    public required string Email { get; set; }

    public required string Nome { get; set; }

    public string? Foto { get; set; }

    public DateTimeOffset CriadoEm { get; set; }
}

// Entidades do EF Core ficam aqui: o domínio continua com os próprios tipos.
public sealed class TransacaoSalva : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public int Id { get; set; }

    public required string Chave { get; set; }

    public DateOnly Data { get; set; }

    public decimal Valor { get; set; }

    public required string Descricao { get; set; }

    public TipoDeTransacao Tipo { get; set; }

    public string? IdExterno { get; set; }

    public int Ocorrencia { get; set; } = 1;

    public string? Categoria { get; set; }

    public bool Oculta { get; set; }

    public Banco Banco { get; set; }
}

public sealed class ExtratoImportado : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public int Id { get; set; }

    public DateOnly? CobertoAte { get; set; }

    public decimal? SaldoFinal { get; set; }

    public Banco Banco { get; set; } = Banco.Inter;
}

public sealed class MesEnviado : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public int Ano { get; set; }

    public int Mes { get; set; }

    public DateTimeOffset EnviadoEm { get; set; }
}

/// <summary>A chave é a descrição limpa (<see cref="Categorizador.ChaveDaDescricao"/>), então cada descrição tem uma correção só.</summary>
public sealed class OrcamentoSalvo : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public required string Grupo { get; set; }

    public decimal Limite { get; set; }
}

/// <summary>A decisão do admin sobre um recorrente, pela descrição normalizada.</summary>
public sealed class RecorrenteSalvo : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public required string Chave { get; set; }

    public required string Descricao { get; set; }

    public bool Ignorada { get; set; }

    public decimal? Valor { get; set; }

    public int? Dia { get; set; }
}

public sealed class CategoriaAprendidaSalva : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public required string Chave { get; set; }

    public required string Descricao { get; set; }

    public required string Categoria { get; set; }
}

/// <summary>Só o SHA-256 do token do atalho; o token em si nunca chega ao banco.</summary>
public sealed class TokenDoAtalhoSalvo : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public int Id { get; set; }

    public required string Nome { get; set; }

    public required string Resumo { get; set; }

    public DateTimeOffset CriadoEm { get; set; }

    public DateTimeOffset? UsadoEm { get; set; }
}

/// <summary>Um navegador que recebe as notificações da conta.</summary>
public sealed class AparelhoDaConta : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public required string Endereco { get; set; }

    public required string ChavePublica { get; set; }

    public required string Segredo { get; set; }

    public DateTimeOffset CriadoEm { get; set; }
}

/// <summary>Um tipo de notificação que a conta não quer. Sem linha, está ligado.</summary>
public sealed class AvisoDesligado : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public TipoDeAviso Tipo { get; set; }
}

/// <summary>O dia do último aviso de cada tipo que já chegou.</summary>
public sealed class AvisoEnviadoSalvo : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public TipoDeAviso Tipo { get; set; }

    public DateOnly Dia { get; set; }
}

/// <summary>Em que pé está a conexão com o banco. Uma linha por conta, sem chave nem senha nenhuma.</summary>
public sealed class SincronizacaoDoBanco : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public DateOnly Inicio { get; set; }

    public DateTimeOffset? TentativaEm { get; set; }

    public DateTimeOffset? SucessoEm { get; set; }

    public DateOnly? Ate { get; set; }

    public DateTimeOffset? BancoLidoEm { get; set; }

    public DateTimeOffset? VenceEm { get; set; }

    public FalhaDoBanco? Problema { get; set; }

    public DateOnly? FaturaQueNaoFechou { get; set; }
}

/// <summary>Uma meta de dinheiro que a pessoa criou.</summary>
public sealed class ObjetivoSalvo : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public int Id { get; set; }

    public required string Nome { get; set; }

    public decimal Meta { get; set; }

    public decimal Guardado { get; set; }

    public DateOnly? Prazo { get; set; }

    public decimal? PorMes { get; set; }

    public TipoDeObjetivo Tipo { get; set; }

    public IReadOnlyList<string> Titulos { get; set; } = [];

    public int? PercentualDaRendaFixa { get; set; }

    public IReadOnlyList<LinkDoObjetivo> Links { get; set; } = [];
}

/// <summary>Um ativo da última posição da B3. Todas as linhas da conta são do mesmo arquivo.</summary>
public sealed class AtivoNaB3Salvo : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public int Id { get; set; }

    public DateOnly Data { get; set; }

    public required string Nome { get; set; }

    public string? Codigo { get; set; }

    public ClasseDeInvestimento Classe { get; set; }

    public decimal Quantidade { get; set; }

    public decimal Valor { get; set; }

    public string? Titulo { get; set; }

    public DateOnly? Vencimento { get; set; }

    public DateOnly? Emissao { get; set; }

    public decimal? Aplicado { get; set; }
}

/// <summary>Uma compra ou venda na bolsa, do Excel de negociação da B3. Quantidade negativa é venda.</summary>
public sealed class NegociacaoSalva : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public int Id { get; set; }

    public DateOnly Data { get; set; }

    public required string Codigo { get; set; }

    public decimal Quantidade { get; set; }

    public decimal Preco { get; set; }
}

/// <summary>Preço médio ou total aplicado que a pessoa digitou.</summary>
public sealed class CustoInformado : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public required string Chave { get; set; }

    public decimal Valor { get; set; }
}

/// <summary>Quanto investir e as metas da bolsa. Uma linha por conta, e sem ela valem os padrões.</summary>
public sealed class AporteConfigurado : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public decimal Percentual { get; set; }

    public IReadOnlyDictionary<string, decimal>? Metas { get; set; }
}

/// <summary>Um plano de aporte que a pessoa decidiu guardar.</summary>
public sealed class PlanoDeAporteSalvo : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public int Id { get; set; }

    public DateOnly Data { get; set; }

    public decimal Aporte { get; set; }

    public required string Motivo { get; set; }

    public IReadOnlyList<ItemDoPlano> Itens { get; set; } = [];
}

/// <summary>Uma linha por conta. Sem ela, tudo desligado.</summary>
public sealed class PreferenciaSalva : IDoUsuario
{
    public Guid UsuarioId { get; set; }

    public bool SugerirAoImportar { get; set; }

    public bool ExplicarAporte { get; set; }
}

/// <summary>
/// O banco Postgres das contas. Guarda só o que quem entrou escolheu salvar, nunca o que passa pela demonstração.
/// Toda consulta enxerga só as linhas do <see cref="UsuarioAtual"/>, e toda linha nova ganha o id dele.
/// </summary>
public sealed class BancoDoAdmin(DbContextOptions<BancoDoAdmin> opcoes, UsuarioAtual? usuario = null) : DbContext(opcoes)
{
    private readonly UsuarioAtual _usuario = usuario ?? new UsuarioAtual();

    private Guid Dono => _usuario.Id;

    public DbSet<UsuarioSalvo> Usuarios => Set<UsuarioSalvo>();

    public DbSet<TransacaoSalva> Transacoes => Set<TransacaoSalva>();

    public DbSet<ExtratoImportado> Extratos => Set<ExtratoImportado>();

    public DbSet<MesEnviado> MesesEnviados => Set<MesEnviado>();

    public DbSet<CategoriaAprendidaSalva> CategoriasAprendidas => Set<CategoriaAprendidaSalva>();

    public DbSet<OrcamentoSalvo> Orcamentos => Set<OrcamentoSalvo>();

    public DbSet<TokenDoAtalhoSalvo> TokensDoAtalho => Set<TokenDoAtalhoSalvo>();

    public DbSet<RecorrenteSalvo> Recorrentes => Set<RecorrenteSalvo>();

    public DbSet<AparelhoDaConta> Aparelhos => Set<AparelhoDaConta>();

    public DbSet<AvisoDesligado> AvisosDesligados => Set<AvisoDesligado>();

    public DbSet<AvisoEnviadoSalvo> AvisosEnviados => Set<AvisoEnviadoSalvo>();

    public DbSet<SincronizacaoDoBanco> Sincronizacoes => Set<SincronizacaoDoBanco>();

    public DbSet<ObjetivoSalvo> Objetivos => Set<ObjetivoSalvo>();

    public DbSet<AtivoNaB3Salvo> AtivosNaB3 => Set<AtivoNaB3Salvo>();

    public DbSet<NegociacaoSalva> Negociacoes => Set<NegociacaoSalva>();

    public DbSet<CustoInformado> CustosInformados => Set<CustoInformado>();

    public DbSet<AporteConfigurado> AportesConfigurados => Set<AporteConfigurado>();

    public DbSet<PlanoDeAporteSalvo> PlanosDeAporte => Set<PlanoDeAporteSalvo>();

    public DbSet<PreferenciaSalva> Preferencias => Set<PreferenciaSalva>();

    protected override void OnModelCreating(ModelBuilder modelo)
    {
        modelo.Entity<TransacaoSalva>(t =>
        {
            t.HasIndex(x => new { x.UsuarioId, x.Chave }).IsUnique();
            t.Property(x => x.Tipo).HasConversion<string>();
            t.Property(x => x.Banco).HasConversion<string>().HasDefaultValue(Banco.Inter).HasSentinel(Banco.Inter);
            t.Property(x => x.Ocorrencia).HasDefaultValue(1).HasSentinel(1);
        });
        modelo.Entity<MesEnviado>().HasKey(m => new { m.UsuarioId, m.Ano, m.Mes });
        modelo.Entity<CategoriaAprendidaSalva>().HasKey(c => new { c.UsuarioId, c.Chave });
        modelo.Entity<OrcamentoSalvo>().HasKey(o => new { o.UsuarioId, o.Grupo });
        modelo.Entity<RecorrenteSalvo>().HasKey(r => new { r.UsuarioId, r.Chave });
        modelo.Entity<AparelhoDaConta>().HasKey(a => new { a.UsuarioId, a.Endereco });
        modelo.Entity<AvisoDesligado>(a =>
        {
            a.HasKey(x => new { x.UsuarioId, x.Tipo });
            a.Property(x => x.Tipo).HasConversion<string>();
        });
        modelo.Entity<AvisoEnviadoSalvo>(a =>
        {
            a.HasKey(x => new { x.UsuarioId, x.Tipo });
            a.Property(x => x.Tipo).HasConversion<string>();
        });
        modelo.Entity<SincronizacaoDoBanco>(s =>
        {
            s.HasKey(x => x.UsuarioId);
            s.Property(x => x.Problema).HasConversion<string>();
        });
        modelo.Entity<TokenDoAtalhoSalvo>().HasIndex(t => t.Resumo).IsUnique();
        modelo.Entity<ObjetivoSalvo>(o =>
        {
            o.HasIndex(x => x.UsuarioId);
            o.Property(x => x.Tipo).HasConversion<string>();
            EmJson(o.Property(x => x.Titulos));
            EmJson(o.Property(x => x.Links));
        });
        modelo.Entity<AtivoNaB3Salvo>(a =>
        {
            a.HasIndex(x => x.UsuarioId);
            a.Property(x => x.Classe).HasConversion<string>();
        });
        modelo.Entity<NegociacaoSalva>().HasIndex(n => n.UsuarioId);
        modelo.Entity<CustoInformado>().HasKey(c => new { c.UsuarioId, c.Chave });
        modelo.Entity<AporteConfigurado>(a =>
        {
            a.HasKey(x => x.UsuarioId);
            EmJson(a.Property(x => x.Metas));
        });
        modelo.Entity<PlanoDeAporteSalvo>(p =>
        {
            p.HasIndex(x => x.UsuarioId);
            EmJson(p.Property(x => x.Itens));
        });
        modelo.Entity<PreferenciaSalva>().HasKey(p => p.UsuarioId);
        modelo.Entity<ExtratoImportado>().HasIndex(e => e.UsuarioId);
        modelo.Entity<ExtratoImportado>().Property(e => e.Banco).HasConversion<string>().HasDefaultValue(Banco.Inter).HasSentinel(Banco.Inter);
        modelo.Entity<TokenDoAtalhoSalvo>().HasIndex(t => t.UsuarioId);
        modelo.Entity<UsuarioSalvo>(u =>
        {
            u.HasIndex(x => x.GoogleId).IsUnique();
            u.HasIndex(x => x.Email);
        });

        Filtrar<TransacaoSalva>(modelo);
        Filtrar<ExtratoImportado>(modelo);
        Filtrar<MesEnviado>(modelo);
        Filtrar<CategoriaAprendidaSalva>(modelo);
        Filtrar<OrcamentoSalvo>(modelo);
        Filtrar<TokenDoAtalhoSalvo>(modelo);
        Filtrar<RecorrenteSalvo>(modelo);
        Filtrar<AparelhoDaConta>(modelo);
        Filtrar<AvisoDesligado>(modelo);
        Filtrar<AvisoEnviadoSalvo>(modelo);
        Filtrar<SincronizacaoDoBanco>(modelo);
        Filtrar<ObjetivoSalvo>(modelo);
        Filtrar<AtivoNaB3Salvo>(modelo);
        Filtrar<NegociacaoSalva>(modelo);
        Filtrar<CustoInformado>(modelo);
        Filtrar<AporteConfigurado>(modelo);
        Filtrar<PlanoDeAporteSalvo>(modelo);
        Filtrar<PreferenciaSalva>(modelo);
    }

    /// <summary>Lista curta que só se lê e grava inteira: vai como texto JSON na própria linha.</summary>
    private static void EmJson<T>(PropertyBuilder<T> propriedade) => propriedade.HasConversion(
        valor => JsonSerializer.Serialize(valor, JsonSerializerOptions.Default),
        texto => JsonSerializer.Deserialize<T>(texto, JsonSerializerOptions.Default)!,
        new ValueComparer<T>(
            (a, b) => JsonSerializer.Serialize(a, JsonSerializerOptions.Default) == JsonSerializer.Serialize(b, JsonSerializerOptions.Default),
            valor => JsonSerializer.Serialize(valor, JsonSerializerOptions.Default).GetHashCode(StringComparison.Ordinal)));

    // O filtro lê o usuário desta instância a cada consulta, inclusive em ExecuteUpdate e ExecuteDelete.
    private void Filtrar<T>(ModelBuilder modelo)
        where T : class, IDoUsuario =>
        modelo.Entity<T>().HasQueryFilter(x => x.UsuarioId == Dono);

    public override Task<int> SaveChangesAsync(bool aceitarTudo, CancellationToken cancelamento = default)
    {
        MarcarDono();
        return base.SaveChangesAsync(aceitarTudo, cancelamento);
    }

    public override int SaveChanges(bool aceitarTudo)
    {
        MarcarDono();
        return base.SaveChanges(aceitarTudo);
    }

    private void MarcarDono()
    {
        foreach (var novo in ChangeTracker.Entries<IDoUsuario>().Where(e => e.State == EntityState.Added))
        {
            novo.Entity.UsuarioId = Dono;
        }
    }

    // Texto e número guardam o valor exato no Postgres e no SQLite em memória dos testes, com o mesmo modelo.
    protected override void ConfigureConventions(ModelConfigurationBuilder convencoes)
    {
        convencoes.Properties<decimal>().HaveConversion<string>();
        convencoes.Properties<DateTimeOffset>().HaveConversion<long>();
    }
}
