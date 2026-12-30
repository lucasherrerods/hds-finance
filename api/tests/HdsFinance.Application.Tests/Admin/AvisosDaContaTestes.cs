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

internal sealed class AvisosEnviadosFalsos : IRegistroDeAvisos
{
    private readonly Dictionary<TipoDeAviso, DateOnly> _dias = [];

    public Task<IReadOnlyList<AvisoEnviado>> ListarAsync(CancellationToken cancelamento = default) =>
        Task.FromResult<IReadOnlyList<AvisoEnviado>>([.. _dias.Select(d => new AvisoEnviado(d.Key, d.Value))]);

    public Task MarcarAsync(AvisoEnviado aviso, CancellationToken cancelamento = default)
    {
        _dias[aviso.Tipo] = aviso.Dia;
        return Task.CompletedTask;
    }
}

public class AvisosDaContaTestes
{
    private static readonly Aparelho Celular = new("https://push.exemplo/celular", "chave", "segredo");

    private readonly CanalFalso _canal = new();
    private readonly AparelhosFalsos _aparelhos = new();
    private readonly RegistroFalso _registro = new();
    private readonly AvisosEnviadosFalsos _enviados = new();
    private readonly IRepositorioDeTransacoes _transacoes = Substitute.For<IRepositorioDeTransacoes>();
    private readonly IRepositorioDeOrcamentos _orcamentos = Substitute.For<IRepositorioDeOrcamentos>();

    private readonly IRepositorioDeRecorrentes _recorrentes = Substitute.For<IRepositorioDeRecorrentes>();

    // Segunda-feira.
    private readonly FakeTimeProvider _tempo = new(new DateTimeOffset(2026, 12, 7, 12, 0, 0, TimeSpan.Zero));

    public AvisosDaContaTestes()
    {
        _transacoes.ListarAsync(Arg.Any<CancellationToken>()).Returns([]);
        _recorrentes.ListarAsync(Arg.Any<CancellationToken>()).Returns([]);
        _orcamentos.ListarAsync(Arg.Any<CancellationToken>()).Returns(new Dictionary<string, decimal> { ["Transporte"] = 100m });
    }

    private NotificarAparelhos Notificar() => new(_aparelhos, _canal, _tempo);

    private AvisosDaConta Avisos() => new(Notificar(), _transacoes, _orcamentos, _recorrentes, _enviados, _registro, Categorizador.Padrao, _tempo);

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

    private void As(int hora, int dia = 7) => _tempo.SetUtcNow(new DateTimeOffset(2026, 12, dia, hora, 0, 0, TimeSpan.Zero));

    private static readonly Transacao Padaria = LancamentoRapido.Criar(new DateOnly(2026, 12, 7), 10m, "Padaria", null, "a");

    private IEnumerable<string> Textos => _canal.Enviados.Select(e => e.Aviso.Texto);

    [Fact]
    public async Task A_noite_conta_o_dia_uma_vez_so_mesmo_com_varias_tentativas()
    {
        await ComCelularAsync();
        _transacoes.ListarAsync(Arg.Any<CancellationToken>()).Returns([Padaria]);
        _recorrentes.ListarAsync(Arg.Any<CancellationToken>()).Returns([new RecorrenteDefinida("Internet", Valor: 100m, Dia: 8)]);

        As(19);
        await Avisos().DaHoraAsync();
        As(22);
        await Avisos().DaHoraAsync();
        As(2, dia: 8);
        await Avisos().DaHoraAsync();

        _canal.Enviados.Should().ContainSingle().Which.Aviso.Should().Be(
            new Aviso("Seu dia", "1 compra no Apple Pay hoje. Amanhã costuma cair: Internet.", "/painel"));
    }

    [Fact]
    public async Task Agendador_atrasado_depois_da_meia_noite_ainda_conta_o_dia_que_passou()
    {
        await ComCelularAsync();
        _transacoes.ListarAsync(Arg.Any<CancellationToken>()).Returns([Padaria]);
        _recorrentes.ListarAsync(Arg.Any<CancellationToken>()).Returns([new RecorrenteDefinida("Internet", Valor: 100m, Dia: 8)]);

        As(1, dia: 8);
        await Avisos().DaHoraAsync();

        Textos.Should().Equal("1 compra no Apple Pay ontem. Hoje costuma cair: Internet.");
    }

    [Fact]
    public async Task Sem_compra_no_dia_tambem_avisa_mas_conta_vazia_nao()
    {
        await ComCelularAsync();
        As(20);

        await Avisos().DaHoraAsync();
        _canal.Enviados.Should().BeEmpty();

        _transacoes.ListarAsync(Arg.Any<CancellationToken>()).Returns([Viagem(10, 2)]);
        await Avisos().DaHoraAsync();
        Textos.Should().Equal("Nenhum gasto anotado hoje.");
    }

    [Fact]
    public async Task De_manha_diz_como_o_mes_esta_e_lembra_do_extrato_de_3_dias()
    {
        await ComCelularAsync();
        await _registro.RegistrarExtratoAsync(new DateOnly(2026, 12, 5), null);
        _transacoes.ListarAsync(Arg.Any<CancellationToken>()).Returns(
            [new Transacao(new DateOnly(2026, 12, 1), 1000m, "Salario", TipoDeTransacao.Comum), Viagem(250, 2)]);
        _recorrentes.ListarAsync(Arg.Any<CancellationToken>()).Returns([new RecorrenteDefinida("Internet", Valor: 100m, Dia: 8)]);

        As(13);
        await Avisos().DaHoraAsync();
        await Avisos().DaHoraAsync();
        As(8, dia: 8);
        await Avisos().DaHoraAsync();

        Textos.Should().Equal(
            "Você usou 35% do que dezembro deixa gastar, e faltam 24 dias.",
            "Você usou 35% do que dezembro deixa gastar, e faltam 23 dias. Hoje costuma cair: Internet. Seu último extrato tem 3 dias: inclua um novo para os números ficarem certos.");
    }

    [Fact]
    public async Task Aviso_que_nao_chegou_e_tentado_de_novo()
    {
        await ComCelularAsync();
        _transacoes.ListarAsync(Arg.Any<CancellationToken>()).Returns([Padaria]);
        _canal.Expirados.Add(Celular.Endereco);
        As(20);
        await Avisos().DaHoraAsync();

        _canal.Expirados.Clear();
        await ComCelularAsync();
        await Avisos().DaHoraAsync();

        _canal.Enviados.Should().ContainSingle();
    }

    [Fact]
    public async Task O_teste_diz_se_algum_aparelho_recebeu()
    {
        (await Notificar().TestarAsync()).Should().BeFalse();
        await ComCelularAsync();
        (await Notificar().TestarAsync()).Should().BeTrue();
    }

    [Theory]
    [InlineData(3, true, 60, 0, "3 compras no Apple Pay hoje, 60% do que dava para gastar.")]
    [InlineData(1, false, 130, 0, "1 compra hoje, acima do que dava para gastar.")]
    [InlineData(0, false, null, 2, "Nenhum gasto anotado hoje. Amanhã costuma cair: Conta 1 e Conta 2.")]
    [InlineData(0, false, null, 4, "Nenhum gasto anotado hoje. Amanhã costuma cair: Conta 1, Conta 2 e mais 2.")]
    public void O_texto_do_dia_nao_traz_valores(int compras, bool soDoAtalho, int? percentual, int contas, string texto) =>
        TextoDosAvisos.Dia(new ResumoDoDia(compras, soDoAtalho, percentual, Enumerable.Range(1, contas).Select(i => $"Conta {i}").ToList()))
            .Should().Be(new Aviso("Seu dia", texto, "/painel"));

    [Theory]
    [InlineData(null, 30, "Nenhum movimento em dezembro ainda.")]
    [InlineData(100, 1, "Você já usou tudo o que dezembro deixava gastar, e falta 1 dia.")]
    [InlineData(80, 0, "Você usou 80% do que dezembro deixa gastar, e hoje é o último dia.")]
    public void O_texto_da_manha_acompanha_o_mes(int? usado, int faltam, string texto) =>
        TextoDosAvisos.Manha(new ComecoDoDia(new MesDeReferencia(2026, 12), usado, faltam, [])).Texto.Should().Be(texto);

    private static List<Transacao> FaturaQueVenceNoDia10(bool paga)
    {
        List<Transacao> lista =
        [
            new(new DateOnly(2026, 11, 20), -300m, "Mercado", TipoDeTransacao.CompraNoCartao, "fatura|2026-12-10|compra|0"),
            new(new DateOnly(2026, 12, 10), 300m, "Pagamento da fatura", TipoDeTransacao.PagamentoDeFatura, "fatura|2026-12-10|total|0"),
        ];
        if (paga)
        {
            lista.Add(new Transacao(new DateOnly(2026, 12, 6), -300m, "Pagamento fatura", TipoDeTransacao.Comum, "PG"));
        }

        return lista;
    }

    [Fact]
    public async Task A_fatura_sem_pagamento_avisa_uma_vez_antes_e_outra_no_dia()
    {
        await ComCelularAsync();
        _transacoes.ListarAsync(Arg.Any<CancellationToken>()).Returns(FaturaQueVenceNoDia10(paga: false));

        foreach (var dia in new[] { 7, 8, 9, 10, 11 })
        {
            As(13, dia);
            await Avisos().DaHoraAsync();
            As(20, dia);
            await Avisos().DaHoraAsync();
        }

        _canal.Enviados.Select(e => e.Aviso).Where(a => a.Titulo.StartsWith("Fatura", StringComparison.Ordinal)).Should().Equal(
            new Aviso("Fatura vence em 3 dias", "O pagamento da fatura do Inter ainda não apareceu na conta.", "/painel/cartao"),
            new Aviso("Fatura vence hoje", "O pagamento da fatura do Inter ainda não apareceu na conta.", "/painel/cartao"));
    }

    [Fact]
    public async Task A_fatura_paga_nao_avisa()
    {
        await ComCelularAsync();
        _transacoes.ListarAsync(Arg.Any<CancellationToken>()).Returns(FaturaQueVenceNoDia10(paga: true));

        As(9, dia: 9);
        await Avisos().DaHoraAsync();

        _canal.Enviados.Should().ContainSingle().Which.Aviso.Titulo.Should().Be("Bom dia");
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
