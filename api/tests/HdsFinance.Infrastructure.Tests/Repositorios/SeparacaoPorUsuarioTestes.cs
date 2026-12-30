using Microsoft.Extensions.Time.Testing;
using FluentAssertions;
using HdsFinance.Application.Acesso;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Assistente;
using HdsFinance.Domain;
using HdsFinance.Infrastructure.Repositorios;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace HdsFinance.Infrastructure.Tests.Repositorios;

public sealed class SeparacaoPorUsuarioTestes : IDisposable
{
    private readonly SqliteConnection _conexao = new("DataSource=:memory:");
    private static readonly IdentidadeDoGoogle Ana = new("google-ana", "ana@exemplo.com", "Ana", "https://exemplo.com/ana.png");
    private static readonly IdentidadeDoGoogle Beto = new("google-beto", "beto@exemplo.com", "Beto", null);
    private static readonly Transacao Mercado = new(new DateOnly(2026, 10, 3), -80m, "Mercado", TipoDeTransacao.Comum);

    private static readonly Aparelho Celular = new("https://web.push.apple.com/abc", "chave", "segredo");

    private static readonly Objetivo Viagem = new(0, "Viagem", 12000m, 900.50m, new DateOnly(2027, 7, 1), 500m, TipoDeObjetivo.Viagem)
    {
        Titulos = ["CDB1"],
        PercentualDaRendaFixa = 40,
        Links = [new LinkDoObjetivo("https://exemplo.com/hotel", "Hotel")],
    };

    private static readonly EstadoDoBanco Sincronizacao = new(
        new DateOnly(2026, 12, 1), DateTimeOffset.UnixEpoch, DateTimeOffset.UnixEpoch, new DateOnly(2026, 12, 28), Problema: FalhaDoBanco.ForaDoAr, FaturaQueNaoFechou: new DateOnly(2026, 12, 10));

    private static readonly PlanoDeAporte Plano = new(0, new DateOnly(2026, 12, 30), 480m, "Meta", [new ItemDoPlano("EMPRESA", "ABCD3", 480m, 12m, 40m)]);

    private static readonly PosicaoNaB3 Posicao = new(
        new DateOnly(2026, 12, 29), [new AtivoNaB3("EMPRESA EXEMPLO", "ABCD3", ClasseDeInvestimento.RendaVariavel, 10.5m, 320.45m),
            new AtivoNaB3("CDB", null, ClasseDeInvestimento.RendaFixa, 1m, 10m, "CDB1", new DateOnly(2028, 1, 10)) { Emissao = new DateOnly(2026, 12, 1), Aplicado = 9m }]);

    public SeparacaoPorUsuarioTestes()
    {
        _conexao.Open();
        using var banco = NovoBanco(null);
        banco.Database.EnsureCreated();
    }

    public void Dispose() => _conexao.Dispose();

    private BancoDoAdmin NovoBanco(Guid? usuario)
    {
        var atual = new UsuarioAtual();
        if (usuario is { } id)
        {
            atual.Definir(id);
        }

        return new BancoDoAdmin(new DbContextOptionsBuilder<BancoDoAdmin>().UseSqlite(_conexao).Options, atual);
    }

    private async Task<Guid> EntrarAsync(IdentidadeDoGoogle identidade)
    {
        await using var banco = NovoBanco(null);
        return (await new UsuariosPostgres(banco).EntrarAsync(identidade)).Usuario.Id;
    }

    [Fact]
    public async Task Cada_usuario_ve_so_as_proprias_transacoes_e_a_mesma_chave_vale_para_os_dois()
    {
        var ana = await EntrarAsync(Ana);
        var beto = await EntrarAsync(Beto);
        await using (var banco = NovoBanco(ana))
        {
            await new RepositorioPostgres(banco).AdicionarAsync([Mercado]);
        }

        await using (var banco = NovoBanco(beto))
        {
            var repositorio = new RepositorioPostgres(banco);
            (await repositorio.ListarAsync()).Should().BeEmpty();
            (await repositorio.ChavesExistentesAsync([Mercado.ChaveDeDeduplicacao])).Should().BeEmpty();
            (await repositorio.DefinirOrigemAsync(Mercado.ChaveDeDeduplicacao, "outro", Mercado.Data)).Should().BeFalse();
            await repositorio.AdicionarAsync([Mercado]);
            (await repositorio.RemoverMesAsync(new MesDeReferencia(2026, 10))).Should().Be(1);
        }

        await using var daAna = NovoBanco(ana);
        (await new RepositorioPostgres(daAna).ListarAsync()).Should().Equal(Mercado);
    }

    [Fact]
    public async Task Orcamentos_e_meses_enviados_sao_de_cada_um()
    {
        var ana = await EntrarAsync(Ana);
        var beto = await EntrarAsync(Beto);
        await using (var banco = NovoBanco(ana))
        {
            await new OrcamentosPostgres(banco).DefinirAsync("Casa", 500m);
            await new RegistroPostgres(banco).MarcarEnviadoAsync(new MesDeReferencia(2026, 10), DateTimeOffset.UnixEpoch);
        }

        await using (var banco = NovoBanco(beto))
        {
            await new OrcamentosPostgres(banco).DefinirAsync("Casa", 900m);
            (await new RegistroPostgres(banco).JaEnviadoAsync(new MesDeReferencia(2026, 10))).Should().BeFalse();
        }

        await using var daAna = NovoBanco(ana);
        (await new OrcamentosPostgres(daAna).ListarAsync()).Should().Equal(new Dictionary<string, decimal> { ["Casa"] = 500m });
    }

    [Fact]
    public async Task Entrar_de_novo_atualiza_nome_e_foto_sem_criar_outro_usuario_e_guarda_quando_entrou_a_primeira_vez()
    {
        var naPrimeira = new DateTimeOffset(2026, 3, 14, 12, 0, 0, TimeSpan.Zero);
        await using (var banco1 = NovoBanco(null))
        {
            await new UsuariosPostgres(banco1, new FakeTimeProvider(naPrimeira)).EntrarAsync(Ana);
        }

        var primeira = await EntrarAsync(Ana);
        await using var banco = NovoBanco(null);
        var segunda = await new UsuariosPostgres(banco, new FakeTimeProvider(naPrimeira.AddMonths(5))).EntrarAsync(Ana with { Nome = "Ana Souza", Foto = null });

        segunda.Novo.Should().BeFalse();
        segunda.Usuario.Should().Be(new Usuario(primeira, "ana@exemplo.com", "Ana Souza", null, naPrimeira));
        (await new UsuariosPostgres(banco).ObterAsync(primeira)).Should().Be(segunda.Usuario);
        (await new UsuariosPostgres(banco).PorEmailAsync("ANA@exemplo.com ")).Should().Be(segunda.Usuario);
    }

    [Fact]
    public async Task Adota_os_dados_de_antes_dos_usuarios()
    {
        await using (var semDono = NovoBanco(null))
        {
            await new RepositorioPostgres(semDono).AdicionarAsync([Mercado]);
            await new OrcamentosPostgres(semDono).DefinirAsync("Casa", 500m);
        }

        var ana = await EntrarAsync(Ana);
        await using (var banco = NovoBanco(null))
        {
            await new UsuariosPostgres(banco).AdotarDadosSemDonoAsync(ana);
        }

        await using var daAna = NovoBanco(ana);
        (await new RepositorioPostgres(daAna).ListarAsync()).Should().Equal(Mercado);
        (await new OrcamentosPostgres(daAna).ListarAsync()).Should().ContainKey("Casa");
    }

    [Fact]
    public async Task Apagar_a_conta_leva_todos_os_dados_dela_e_so_dela()
    {
        var ana = await EntrarAsync(Ana);
        var beto = await EntrarAsync(Beto);
        foreach (var id in new[] { ana, beto })
        {
            await using var banco = NovoBanco(id);
            await new RepositorioPostgres(banco).AdicionarAsync([Mercado]);
            await new OrcamentosPostgres(banco).DefinirAsync("Casa", 500m);
            await new RegistroPostgres(banco).RegistrarExtratoAsync(new DateOnly(2026, 10, 31), 10m);
            await new TokensDoAtalhoPostgres(banco).CriarAsync("Atalho", $"resumo-{id}", DateTimeOffset.UnixEpoch);
            await new AparelhosPostgres(banco).GuardarAsync(Celular, DateTimeOffset.UnixEpoch);
            await new AvisosDesligadosPostgres(banco).DefinirAsync(TipoDeAviso.Dia, ligado: false);
            await new AvisosEnviadosPostgres(banco).MarcarAsync(new AvisoEnviado(TipoDeAviso.Dia, new DateOnly(2026, 12, 1)));
            await new AvisosEnviadosPostgres(banco).MarcarAsync(new AvisoEnviado(TipoDeAviso.Dia, new DateOnly(2026, 12, 2)));
            await new SincronizacaoPostgres(banco).GuardarAsync(Sincronizacao);
            await new ObjetivosPostgres(banco).AdicionarAsync(Viagem);
            await new PreferenciasPostgres(banco).DefinirAsync(new PreferenciasDaIa(true));
            await new PosicaoPostgres(banco).SubstituirAsync(Posicao);
            await new AportesPostgres(banco).ConfigurarAsync(new ConfiguracaoDoAporte(25m));
            await new AportesPostgres(banco).GuardarPlanoAsync(Plano);
        }

        await using (var banco = NovoBanco(null))
        {
            await new UsuariosPostgres(banco).ApagarAsync(ana);
            (await new UsuariosPostgres(banco).ObterAsync(ana)).Should().BeNull();
        }

        await using (var daAna = NovoBanco(ana))
        {
            (await new RepositorioPostgres(daAna).ListarAsync()).Should().BeEmpty();
            (await new OrcamentosPostgres(daAna).ListarAsync()).Should().BeEmpty();
            (await new AparelhosPostgres(daAna).ListarAsync()).Should().BeEmpty();
            (await new AvisosDesligadosPostgres(daAna).ListarAsync()).Should().BeEmpty();
            (await new RegistroPostgres(daAna).CoberturaAsync()).CobertoAte.Should().BeNull();
            (await new AvisosEnviadosPostgres(daAna).ListarAsync()).Should().BeEmpty();
            (await new SincronizacaoPostgres(daAna).ObterAsync()).Should().BeNull();
            (await new ObjetivosPostgres(daAna).ListarAsync()).Should().BeEmpty();
            (await new PosicaoPostgres(daAna).ObterAsync()).Should().BeNull();
            (await new AportesPostgres(daAna).PlanosAsync()).Should().BeEmpty();
            (await new AportesPostgres(daAna).ConfiguracaoAsync()).Should().Be(new ConfiguracaoDoAporte());
            (await new PreferenciasPostgres(daAna).ObterAsync()).SugerirAoImportar.Should().BeFalse();
        }

        await using var doBeto = NovoBanco(beto);
        (await new RepositorioPostgres(doBeto).ListarAsync()).Should().Equal(Mercado);
        (await new TokensDoAtalhoPostgres(doBeto).ListarAsync()).Should().HaveCount(1);
        (await new AparelhosPostgres(doBeto).ListarAsync()).Should().HaveCount(1);
        (await new AvisosEnviadosPostgres(doBeto).ListarAsync()).Should().Equal(new AvisoEnviado(TipoDeAviso.Dia, new DateOnly(2026, 12, 2)));
        (await new SincronizacaoPostgres(doBeto).ObterAsync()).Should().Be(Sincronizacao);
        (await new ObjetivosPostgres(doBeto).ListarAsync()).Should().HaveCount(1);
        (await new PosicaoPostgres(doBeto).ObterAsync()).Should().BeEquivalentTo(Posicao);
        (await new AportesPostgres(doBeto).PlanosAsync()).Should().HaveCount(1);
        (await new PreferenciasPostgres(doBeto).ObterAsync()).SugerirAoImportar.Should().BeTrue();
    }

    [Fact]
    public async Task Negociacoes_e_custos_sao_de_cada_um_e_o_periodo_reenviado_troca_so_ele_mesmo()
    {
        static NegociacaoNaB3 Compra(int mes, decimal quantidade) => new(new DateOnly(2026, mes, 5), "ABCD3", quantidade, 10m);
        var ana = await EntrarAsync(Ana);
        var beto = await EntrarAsync(Beto);
        await using (var banco = NovoBanco(beto))
        {
            await new PosicaoPostgres(banco).IncluirNegociacoesAsync([Compra(2, 1m)]);
            await new PosicaoPostgres(banco).InformarCustoAsync("ABCD3", 7m);
        }

        await using (var banco = NovoBanco(ana))
        {
            var posicao = new PosicaoPostgres(banco);
            await posicao.SubstituirAsync(Posicao);
            await posicao.IncluirNegociacoesAsync([Compra(1, 1m), Compra(2, 2m), Compra(3, 3m)]);
            await posicao.IncluirNegociacoesAsync([Compra(3, 4m), Compra(4, 5m)]);
            await posicao.InformarCustoAsync("ABCD3", 11m);
            await posicao.InformarCustoAsync("ABCD3", 12.5m);
            await posicao.InformarCustoAsync("CDB1", 9m);
            await posicao.InformarCustoAsync("CDB1", null);
        }

        await using (var banco = NovoBanco(ana))
        {
            var custos = await new PosicaoPostgres(banco).CustosAsync();
            custos.Negociacoes.Should().Equal(Compra(1, 1m), Compra(2, 2m), Compra(3, 4m), Compra(4, 5m));
            custos.Informados.Should().Equal(new Dictionary<string, decimal> { ["ABCD3"] = 12.5m });

            await new PosicaoPostgres(banco).RemoverAsync();
            (await new PosicaoPostgres(banco).CustosAsync()).Should().BeEquivalentTo(new CustosDaCarteira([], new Dictionary<string, decimal>()));
        }

        await using var doBeto = NovoBanco(beto);
        var dele = await new PosicaoPostgres(doBeto).CustosAsync();
        dele.Negociacoes.Should().ContainSingle();
        dele.Informados["ABCD3"].Should().Be(7m);
        await new UsuariosPostgres(doBeto).ApagarAsync(beto);
        (await new PosicaoPostgres(doBeto).CustosAsync()).Negociacoes.Should().BeEmpty();
    }

    [Fact]
    public async Task Objetivos_e_preferencias_sao_de_cada_um()
    {
        var ana = await EntrarAsync(Ana);
        var beto = await EntrarAsync(Beto);
        await using (var banco = NovoBanco(ana))
        {
            await new ObjetivosPostgres(banco).AdicionarAsync(Viagem);
            await new PreferenciasPostgres(banco).DefinirAsync(new PreferenciasDaIa(true));
        }

        await using var daAna = NovoBanco(ana);
        var salvo = (await new ObjetivosPostgres(daAna).ListarAsync()).Should().ContainSingle().Subject;
        salvo.Should().BeEquivalentTo(Viagem with { Id = salvo.Id });

        await using var doBeto = NovoBanco(beto);
        var objetivos = new ObjetivosPostgres(doBeto);
        (await objetivos.ListarAsync()).Should().BeEmpty();
        (await objetivos.AtualizarAsync(salvo with { Nome = "Outro" })).Should().BeFalse();
        (await objetivos.RemoverAsync(salvo.Id)).Should().BeFalse();
        (await new PreferenciasPostgres(doBeto).ObterAsync()).SugerirAoImportar.Should().BeFalse();
        (await new ObjetivosPostgres(daAna).ListarAsync()).Should().BeEquivalentTo([salvo]);
    }

    [Fact]
    public async Task O_aporte_configurado_e_os_planos_sao_de_cada_um()
    {
        var ana = await EntrarAsync(Ana);
        var beto = await EntrarAsync(Beto);
        var metas = new Dictionary<string, decimal> { ["ABCD3"] = 20.5m };
        await using (var banco = NovoBanco(ana))
        {
            await new AportesPostgres(banco).ConfigurarAsync(new ConfiguracaoDoAporte());
            await new AportesPostgres(banco).ConfigurarAsync(new ConfiguracaoDoAporte(25m, metas));
            await new AportesPostgres(banco).GuardarPlanoAsync(Plano);
        }

        await using var daAna = new AportesDaConta(NovoBanco(ana));
        var salvo = (await daAna.Aportes.PlanosAsync()).Should().ContainSingle().Subject;
        salvo.Should().BeEquivalentTo(Plano with { Id = salvo.Id });
        (await daAna.Aportes.ConfiguracaoAsync()).Should().BeEquivalentTo(new ConfiguracaoDoAporte(25m, metas));

        await using var doBeto = new AportesDaConta(NovoBanco(beto));
        (await doBeto.Aportes.ConfiguracaoAsync()).Should().Be(new ConfiguracaoDoAporte());
        (await doBeto.Aportes.PlanosAsync()).Should().BeEmpty();
        (await doBeto.Aportes.ApagarPlanoAsync(salvo.Id)).Should().BeFalse();
        (await daAna.Aportes.ApagarPlanoAsync(salvo.Id)).Should().BeTrue();
    }

    private sealed record AportesDaConta(BancoDoAdmin Banco) : IAsyncDisposable
    {
        public AportesPostgres Aportes { get; } = new(Banco);

        public ValueTask DisposeAsync() => Banco.DisposeAsync();
    }

    [Fact]
    public async Task A_posicao_da_b3_e_de_cada_um_e_a_nova_troca_a_anterior()
    {
        var ana = await EntrarAsync(Ana);
        var beto = await EntrarAsync(Beto);
        await using (var banco = NovoBanco(ana))
        {
            await new PosicaoPostgres(banco).SubstituirAsync(Posicao with { Data = new DateOnly(2026, 11, 1) });
            await new PosicaoPostgres(banco).SubstituirAsync(Posicao);
        }

        await using (var banco = NovoBanco(beto))
        {
            (await new PosicaoPostgres(banco).ObterAsync()).Should().BeNull();
            (await new PosicaoPostgres(banco).RemoverAsync()).Should().BeFalse();
            await new PosicaoPostgres(banco).SubstituirAsync(Posicao with { Data = new DateOnly(2026, 10, 1) });
        }

        await using var daAna = NovoBanco(ana);
        (await new PosicaoPostgres(daAna).ObterAsync()).Should().BeEquivalentTo(Posicao);
    }

    [Fact]
    public async Task Cada_usuario_ve_e_remove_so_os_proprios_aparelhos()
    {
        var ana = await EntrarAsync(Ana);
        var beto = await EntrarAsync(Beto);
        await using (var banco = NovoBanco(ana))
        {
            await new AparelhosPostgres(banco).GuardarAsync(Celular, DateTimeOffset.UnixEpoch);
            await new AparelhosPostgres(banco).GuardarAsync(Celular with { Segredo = "outro" }, DateTimeOffset.UnixEpoch);
        }

        await using (var banco = NovoBanco(beto))
        {
            (await new AparelhosPostgres(banco).ListarAsync()).Should().BeEmpty();
            await new AparelhosPostgres(banco).RemoverAsync(Celular.Endereco);
        }

        await using var daAna = NovoBanco(ana);
        (await new AparelhosPostgres(daAna).ListarAsync()).Should().Equal(new AparelhoSalvo(Celular with { Segredo = "outro" }, DateTimeOffset.UnixEpoch));
        await using var semUsuario = NovoBanco(null);
        (await new UsuariosPostgres(semUsuario).ComAparelhosAsync()).Should().Equal(ana);
    }

    [Fact]
    public async Task Desligar_um_aviso_vale_so_para_a_propria_conta()
    {
        var ana = await EntrarAsync(Ana);
        var beto = await EntrarAsync(Beto);
        await using (var banco = NovoBanco(ana))
        {
            await new AvisosDesligadosPostgres(banco).DefinirAsync(TipoDeAviso.Dia, ligado: false);
            await new AvisosDesligadosPostgres(banco).DefinirAsync(TipoDeAviso.Dia, ligado: false);
            await new AvisosDesligadosPostgres(banco).DefinirAsync(TipoDeAviso.Semana, ligado: true);
        }

        await using (var banco = NovoBanco(beto))
        {
            (await new AvisosDesligadosPostgres(banco).ListarAsync()).Should().BeEmpty();
            await new AvisosDesligadosPostgres(banco).DefinirAsync(TipoDeAviso.Dia, ligado: true);
        }

        await using var daAna = NovoBanco(ana);
        (await new AvisosDesligadosPostgres(daAna).ListarAsync()).Should().Equal(TipoDeAviso.Dia);
        await new AvisosDesligadosPostgres(daAna).DefinirAsync(TipoDeAviso.Dia, ligado: true);
        (await new AvisosDesligadosPostgres(daAna).ListarAsync()).Should().BeEmpty();
    }

    [Fact]
    public async Task O_token_do_atalho_diz_de_quem_ele_e()
    {
        var ana = await EntrarAsync(Ana);
        await using (var banco = NovoBanco(ana))
        {
            await new TokensDoAtalhoPostgres(banco).CriarAsync("Atalho", "resumo-da-ana", DateTimeOffset.UnixEpoch);
        }

        await using var semUsuario = NovoBanco(null);
        (await new TokensDoAtalhoPostgres(semUsuario).UsarAsync("resumo-da-ana", DateTimeOffset.UnixEpoch)).Should().Be(ana);
        (await new TokensDoAtalhoPostgres(semUsuario).UsarAsync("outro", DateTimeOffset.UnixEpoch)).Should().BeNull();
    }
}
