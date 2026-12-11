using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Extratos;
using HdsFinance.Domain;
using Microsoft.Extensions.Time.Testing;
using NSubstitute;

namespace HdsFinance.Application.Tests.Admin;

internal sealed class CanalFalso : ICanalDePush
{
    public string? ChavePublica { get; set; } = "chave-publica";

    public HashSet<string> Expirados { get; } = [];

    public List<(string Endereco, Aviso Aviso)> Enviados { get; } = [];

    public bool Aceita(Aparelho aparelho) => aparelho.Endereco.StartsWith("https://", StringComparison.Ordinal);

    public Task<EntregaDoAviso> EnviarAsync(Aparelho aparelho, Aviso aviso, CancellationToken cancelamento = default)
    {
        if (Expirados.Contains(aparelho.Endereco))
        {
            return Task.FromResult(EntregaDoAviso.Expirado);
        }

        Enviados.Add((aparelho.Endereco, aviso));
        return Task.FromResult(EntregaDoAviso.Entregue);
    }
}

internal sealed class AparelhosFalsos : IRepositorioDeAparelhos
{
    private readonly List<AparelhoSalvo> _salvos = [];

    public Task<IReadOnlyList<AparelhoSalvo>> ListarAsync(CancellationToken cancelamento = default) =>
        Task.FromResult<IReadOnlyList<AparelhoSalvo>>([.. _salvos]);

    public Task GuardarAsync(Aparelho aparelho, DateTimeOffset em, CancellationToken cancelamento = default)
    {
        _salvos.Add(new AparelhoSalvo(aparelho, em));
        return Task.CompletedTask;
    }

    public Task RemoverAsync(string endereco, CancellationToken cancelamento = default)
    {
        _salvos.RemoveAll(a => a.Aparelho.Endereco == endereco);
        return Task.CompletedTask;
    }
}

public class AvisosDaContaTestes
{
    private static readonly Aparelho Celular = new("https://push.exemplo/celular", "chave", "segredo");

    private readonly CanalFalso _canal = new();
    private readonly AparelhosFalsos _aparelhos = new();
    private readonly RegistroFalso _registro = new();
    private readonly IRepositorioDeTransacoes _transacoes = Substitute.For<IRepositorioDeTransacoes>();
    private readonly IRepositorioDeOrcamentos _orcamentos = Substitute.For<IRepositorioDeOrcamentos>();

    private readonly IRepositorioDeRecorrentes _recorrentes = Substitute.For<IRepositorioDeRecorrentes>();
    private readonly IRepositorioDeAvisosDesligados _desligados = Substitute.For<IRepositorioDeAvisosDesligados>();

    // Segunda-feira.
    private readonly FakeTimeProvider _tempo = new(new DateTimeOffset(2026, 12, 7, 12, 0, 0, TimeSpan.Zero));

    public AvisosDaContaTestes()
    {
        _transacoes.ListarAsync(Arg.Any<CancellationToken>()).Returns([]);
        _recorrentes.ListarAsync(Arg.Any<CancellationToken>()).Returns([]);
        _desligados.ListarAsync(Arg.Any<CancellationToken>()).Returns([]);
        _orcamentos.ListarAsync(Arg.Any<CancellationToken>()).Returns(new Dictionary<string, decimal> { ["Transporte"] = 100m });
    }

    private NotificarAparelhos Notificar() => new(_aparelhos, _canal, _tempo);

    private AvisosDaConta Avisos() => new(Notificar(), _transacoes, _orcamentos, _recorrentes, _desligados, _registro, Categorizador.Padrao, _tempo);

    private Task ComCelularAsync() => _aparelhos.GuardarAsync(Celular, _tempo.GetUtcNow());

    private static Transacao Viagem(decimal valor, int dia = 5) => new(new DateOnly(2026, 12, dia), -valor, "Uber Viagem", TipoDeTransacao.Comum, $"V{dia}-{valor}");

    [Theory]
    [InlineData(50, 20, null)]
    [InlineData(70, 10, "Transporte passou de 80% do limite do mês.")]
    [InlineData(85, 5, null)]
    [InlineData(90, 10, "Transporte chegou ao limite do mês.")]
    [InlineData(10, 200, "Transporte chegou ao limite do mês.")]
    [InlineData(120, 10, null)]
    public async Task So_avisa_a_compra_que_muda_a_situacao_do_limite(decimal antes, decimal nova, string? esperado)
    {
        await ComCelularAsync();

        await Avisos().OrcamentoAsync([Viagem(antes, 2)], Viagem(nova));

        _canal.Enviados.Select(e => e.Aviso.Texto).Should().Equal(esperado is null ? [] : [esperado]);
    }

    [Fact]
    public async Task Sem_aparelho_nem_le_os_limites()
    {
        await Avisos().OrcamentoAsync([], Viagem(200));

        _canal.Enviados.Should().BeEmpty();
        await _orcamentos.DidNotReceiveWithAnyArgs().ListarAsync(default);
    }

    [Fact]
    public async Task A_compra_do_atalho_avisa_o_limite()
    {
        await ComCelularAsync();
        var registrar = new RegistrarLancamentoRapido(_transacoes, Categorizador.Padrao, _tempo, Avisos());

        await registrar.ExecutarAsync("R$ 90,00", "Uber Viagem", null);

        _canal.Enviados.Should().ContainSingle().Which.Aviso.Titulo.Should().Be("Limite perto do fim");
    }

    [Theory]
    [InlineData(50, 100, "1 compra, gasto 50% menor que na semana anterior.")]
    [InlineData(150, 100, "1 compra, gasto 50% maior que na semana anterior.")]
    [InlineData(100, 100, "1 compra, quase o mesmo gasto da semana anterior.")]
    [InlineData(50, 0, "1 compra na semana. Toque para ver.")]
    [InlineData(0, 100, "Nenhum gasto na semana.")]
    public async Task O_resumo_da_semana_compara_em_porcentagem_sem_valores(decimal semana, decimal anterior, string esperado)
    {
        await ComCelularAsync();
        List<Transacao> guardadas = [];
        if (semana > 0)
        {
            guardadas.Add(Viagem(semana, 2));
        }

        if (anterior > 0)
        {
            guardadas.Add(Viagem(anterior) with { Data = new DateOnly(2026, 11, 25) });
        }

        _transacoes.ListarAsync(Arg.Any<CancellationToken>()).Returns(guardadas);

        await Avisos().SemanaAsync();

        _canal.Enviados.Should().ContainSingle().Which.Aviso.Should().Be(new Aviso("Sua semana de 30/11 a 06/12", esperado, "/painel"));
    }

    [Fact]
    public async Task O_aviso_do_dia_junta_as_compras_e_a_conta_de_amanha()
    {
        await ComCelularAsync();
        _transacoes.ListarAsync(Arg.Any<CancellationToken>()).Returns([LancamentoRapido.Criar(new DateOnly(2026, 12, 7), 10m, "Padaria", null, "a")]);
        _recorrentes.ListarAsync(Arg.Any<CancellationToken>()).Returns([new RecorrenteDefinida("Internet", Valor: 100m, Dia: 8)]);

        await Avisos().DiaAsync();

        _canal.Enviados.Should().ContainSingle().Which.Aviso.Should().Be(
            new Aviso("Seu dia", "1 compra no Apple Pay hoje. Amanhã costuma cair: Internet.", "/painel"));
    }

    [Fact]
    public async Task Dia_sem_compra_nem_conta_chegando_nao_gera_aviso()
    {
        await ComCelularAsync();

        await Avisos().DiaAsync();

        _canal.Enviados.Should().BeEmpty();
    }

    [Theory]
    [InlineData(3, true, 60, 0, "Seu dia", "3 compras no Apple Pay hoje, 60% do que dava para gastar.")]
    [InlineData(1, false, 130, 0, "Seu dia", "1 compra hoje, acima do que dava para gastar.")]
    [InlineData(0, false, null, 2, "Conta chegando", "Amanhã costuma cair: Conta 1 e Conta 2.")]
    [InlineData(0, false, null, 4, "Conta chegando", "Amanhã costuma cair: Conta 1, Conta 2 e mais 2.")]
    public void O_texto_do_dia_nao_traz_valores(int compras, bool soDoAtalho, int? percentual, int contas, string titulo, string texto) =>
        TextoDosAvisos.Dia(new ResumoDoDia(compras, soDoAtalho, percentual, Enumerable.Range(1, contas).Select(i => $"Conta {i}").ToList()))
            .Should().Be(new Aviso(titulo, texto, "/painel"));

    [Fact]
    public async Task Cada_tipo_desligado_para_de_avisar()
    {
        await ComCelularAsync();
        _desligados.ListarAsync(Arg.Any<CancellationToken>()).Returns(Enum.GetValues<TipoDeAviso>());
        _transacoes.ListarAsync(Arg.Any<CancellationToken>()).Returns([Viagem(50, 2), Viagem(50, 7)]);

        await Avisos().OrcamentoAsync([], Viagem(200));
        await Avisos().DiaAsync();
        await Avisos().SemanaAsync();
        await Avisos().FechamentoAsync(new ResultadoDoFechamento.Enviado(new MesDeReferencia(2026, 11)), recebeEmail: true);

        _canal.Enviados.Should().BeEmpty();
    }

    [Fact]
    public async Task Duas_semanas_sem_gasto_nao_geram_aviso()
    {
        await ComCelularAsync();

        await Avisos().SemanaAsync();

        _canal.Enviados.Should().BeEmpty();
    }

    [Fact]
    public async Task Na_conta_do_dono_o_fechamento_avisa_junto_com_o_e_mail()
    {
        await ComCelularAsync();
        var novembro = new MesDeReferencia(2026, 11);

        await Avisos().FechamentoAsync(new ResultadoDoFechamento.JaEnviado(novembro), recebeEmail: true);
        _canal.Enviados.Should().BeEmpty();
        await Avisos().FechamentoAsync(new ResultadoDoFechamento.Enviado(novembro), recebeEmail: true);

        _canal.Enviados.Should().ContainSingle().Which.Aviso.Texto.Should().StartWith("O mês de novembro de 2026 está completo.");
    }

    [Fact]
    public async Task Nas_outras_contas_o_mes_completo_avisa_uma_vez_so()
    {
        await ComCelularAsync();
        await _registro.RegistrarExtratoAsync(new DateOnly(2026, 11, 30), null);

        await Avisos().FechamentoAsync(null, recebeEmail: false);
        await Avisos().FechamentoAsync(null, recebeEmail: false);

        _canal.Enviados.Should().ContainSingle();
    }

    [Fact]
    public async Task Ativar_guarda_o_aparelho_e_manda_a_confirmacao()
    {
        (await Notificar().AtivarAsync(Celular)).Should().BeTrue();

        (await Notificar().EnderecosAsync()).Should().Equal(Celular.Endereco);
        _canal.Enviados.Should().ContainSingle().Which.Aviso.Titulo.Should().Be("Notificações ativadas");
    }

    [Fact]
    public async Task Recusa_aparelho_invalido_ou_com_o_push_desligado()
    {
        (await Notificar().AtivarAsync(Celular with { Endereco = "http://interno" })).Should().BeFalse();
        _canal.ChavePublica = null;
        (await Notificar().AtivarAsync(Celular)).Should().BeFalse();

        (await Notificar().EnderecosAsync()).Should().BeEmpty();
    }

    [Fact]
    public async Task Passando_do_limite_o_aparelho_mais_antigo_sai()
    {
        for (var i = 0; i <= NotificarAparelhos.Limite; i++)
        {
            await Notificar().AtivarAsync(Celular with { Endereco = $"https://push.exemplo/{i}" });
        }

        (await Notificar().EnderecosAsync()).Should().HaveCount(NotificarAparelhos.Limite).And.NotContain("https://push.exemplo/0");
    }

    [Fact]
    public async Task O_aparelho_que_nao_vale_mais_e_esquecido()
    {
        await ComCelularAsync();
        await _aparelhos.GuardarAsync(Celular with { Endereco = "https://push.exemplo/antigo" }, _tempo.GetUtcNow());
        _canal.Expirados.Add("https://push.exemplo/antigo");

        (await Notificar().EnviarAsync(new Aviso("a", "b", "/painel"))).Should().BeTrue();

        (await Notificar().EnderecosAsync()).Should().Equal(Celular.Endereco);
    }
}
