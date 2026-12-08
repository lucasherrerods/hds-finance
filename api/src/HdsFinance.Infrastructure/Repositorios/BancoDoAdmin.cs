using HdsFinance.Domain;
using Microsoft.EntityFrameworkCore;

namespace HdsFinance.Infrastructure.Repositorios;

// Entidades do EF Core ficam aqui: o domínio continua com os próprios tipos.
public sealed class TransacaoSalva
{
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

public sealed class ExtratoImportado
{
    public int Id { get; set; }

    public DateOnly? CobertoAte { get; set; }

    public decimal? SaldoFinal { get; set; }
}

public sealed class MesEnviado
{
    public int Ano { get; set; }

    public int Mes { get; set; }

    public DateTimeOffset EnviadoEm { get; set; }
}

/// <summary>A chave é a descrição limpa (<see cref="Categorizador.ChaveDaDescricao"/>), então cada descrição tem uma correção só.</summary>
public sealed class OrcamentoSalvo
{
    public required string Grupo { get; set; }

    public decimal Limite { get; set; }
}

/// <summary>A decisão do admin sobre um recorrente, pela descrição normalizada.</summary>
public sealed class RecorrenteSalvo
{
    public required string Chave { get; set; }

    public required string Descricao { get; set; }

    public bool Ignorada { get; set; }

    public decimal? Valor { get; set; }

    public int? Dia { get; set; }
}

public sealed class CategoriaAprendidaSalva
{
    public required string Chave { get; set; }

    public required string Descricao { get; set; }

    public required string Categoria { get; set; }
}

/// <summary>Só o SHA-256 do token do atalho; o token em si nunca chega ao banco.</summary>
public sealed class TokenDoAtalhoSalvo
{
    public int Id { get; set; }

    public required string Nome { get; set; }

    public required string Resumo { get; set; }

    public DateTimeOffset CriadoEm { get; set; }

    public DateTimeOffset? UsadoEm { get; set; }
}

/// <summary>O banco Postgres da área admin. Guarda só os dados do admin, nunca os de quem usa a demonstração.</summary>
public sealed class BancoDoAdmin(DbContextOptions<BancoDoAdmin> opcoes) : DbContext(opcoes)
{
    public DbSet<TransacaoSalva> Transacoes => Set<TransacaoSalva>();

    public DbSet<ExtratoImportado> Extratos => Set<ExtratoImportado>();

    public DbSet<MesEnviado> MesesEnviados => Set<MesEnviado>();

    public DbSet<CategoriaAprendidaSalva> CategoriasAprendidas => Set<CategoriaAprendidaSalva>();

    public DbSet<OrcamentoSalvo> Orcamentos => Set<OrcamentoSalvo>();

    public DbSet<TokenDoAtalhoSalvo> TokensDoAtalho => Set<TokenDoAtalhoSalvo>();

    public DbSet<RecorrenteSalvo> Recorrentes => Set<RecorrenteSalvo>();

    protected override void OnModelCreating(ModelBuilder modelo)
    {
        modelo.Entity<TransacaoSalva>(t =>
        {
            t.HasIndex(x => x.Chave).IsUnique();
            t.Property(x => x.Tipo).HasConversion<string>();
            t.Property(x => x.Banco).HasConversion<string>().HasDefaultValue(Banco.Inter).HasSentinel(Banco.Inter);
            t.Property(x => x.Ocorrencia).HasDefaultValue(1).HasSentinel(1);
        });
        modelo.Entity<MesEnviado>().HasKey(m => new { m.Ano, m.Mes });
        modelo.Entity<CategoriaAprendidaSalva>().HasKey(c => c.Chave);
        modelo.Entity<OrcamentoSalvo>().HasKey(o => o.Grupo);
        modelo.Entity<RecorrenteSalvo>().HasKey(r => r.Chave);
        modelo.Entity<TokenDoAtalhoSalvo>().HasIndex(t => t.Resumo).IsUnique();
    }

    // Texto e número guardam o valor exato no Postgres e no SQLite em memória dos testes, com o mesmo modelo.
    protected override void ConfigureConventions(ModelConfigurationBuilder convencoes)
    {
        convencoes.Properties<decimal>().HaveConversion<string>();
        convencoes.Properties<DateTimeOffset>().HaveConversion<long>();
    }
}
