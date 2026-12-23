using FluentAssertions;
using HdsFinance.Application.Assistente;
using HdsFinance.Domain;

namespace HdsFinance.Application.Tests.Assistente;

public class SugerirCategoriasTestes
{
    private static readonly Transacao[] Transacoes =
    [
        new(new DateOnly(2026, 10, 2), -30m, "Pagamento XPTO", TipoDeTransacao.Comum),
        new(new DateOnly(2026, 10, 3), -50m, "Supermercado Exemplo", TipoDeTransacao.Comum),
    ];

    private static Task<SugestoesDeCategoria> SugerirAsync(IAssistente assistente) =>
        new SugerirCategorias(assistente, new MemoriaDoAssistente(), Categorizador.Padrao).ExecutarAsync(Transacoes);

    [Fact]
    public async Task So_as_sem_categoria_vao_para_a_ia()
    {
        var assistente = new AssistenteFalso("{\"sugestoes\":[]}");

        await SugerirAsync(assistente);

        assistente.Pedidos.Single().Should().Contain("Pagamento XPTO").And.NotContain("Supermercado Exemplo");
    }

    [Fact]
    public async Task Descarta_categoria_inventada_e_descricao_que_nao_foi_pedida()
    {
        var sugestoes = await SugerirAsync(new AssistenteFalso(
            "{\"sugestoes\":[{\"descricao\":\"Pagamento XPTO\",\"categoria\":\"Jogos\"}," +
            "{\"descricao\":\"Outra\",\"categoria\":\"Jogos\"},{\"descricao\":\"Pagamento XPTO\",\"categoria\":\"Inventada\"}]}"));

        sugestoes.Itens.Should().ContainSingle().Which.Should().Be(new SugestaoDeCategoria("Pagamento XPTO", "Jogos", 1, 30m));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("não é json")]
    [InlineData("[1,2]")]
    [InlineData("{\"outra\":[]}")]
    public async Task Sem_resposta_da_ia_avisa_e_devolve_os_gastos_para_escolher_a_mao(string? resposta)
    {
        var sugestoes = await SugerirAsync(new AssistenteFalso(resposta));

        sugestoes.IaRespondeu.Should().BeFalse();
        sugestoes.Itens.Should().Equal(new SugestaoDeCategoria("Pagamento XPTO", null, 1, 30m));
    }

    [Fact]
    public async Task O_que_a_ia_nao_soube_continua_na_lista_sem_categoria()
    {
        var sugestoes = await SugerirAsync(new AssistenteFalso("{\"sugestoes\":[]}"));

        sugestoes.IaRespondeu.Should().BeTrue();
        sugestoes.Itens.Should().Equal(new SugestaoDeCategoria("Pagamento XPTO", null, 1, 30m));
    }

    [Fact]
    public async Task Aceita_descricao_e_categoria_com_caixa_e_espacos_diferentes()
    {
        var sugestoes = await SugerirAsync(new AssistenteFalso(
            "{\"sugestoes\":[{\"descricao\":\"PAGAMENTO  xpto\",\"categoria\":\"jogos\"}]}"));

        sugestoes.Itens.Should().Equal(new SugestaoDeCategoria("Pagamento XPTO", "Jogos", 1, 30m));
    }

    [Fact]
    public async Task Resposta_quebrada_nao_fica_guardada_e_a_proxima_tentativa_pergunta_de_novo()
    {
        var assistente = new AssistenteEmFila("não é json", "{\"sugestoes\":[{\"descricao\":\"Pagamento XPTO\",\"categoria\":\"Jogos\"}]}");
        var sugerir = new SugerirCategorias(assistente, new MemoriaDoAssistente(), Categorizador.Padrao);

        (await sugerir.ExecutarAsync(Transacoes)).IaRespondeu.Should().BeFalse();
        (await sugerir.ExecutarAsync(Transacoes)).Itens.Single().Categoria.Should().Be("Jogos");
    }

    [Fact]
    public async Task O_mesmo_lugar_vira_uma_sugestao_so_e_pix_para_pessoa_nao_vai_para_a_ia()
    {
        var assistente = new AssistenteFalso("{\"sugestoes\":[{\"descricao\":\"Cantina Ficticia 01\",\"categoria\":\"Jogos\"}]}");
        var dia = new DateOnly(2026, 10, 2);
        var sugerir = new SugerirCategorias(assistente, new MemoriaDoAssistente(), Categorizador.Padrao);
        Transacao[] transacoes =
        [
            new(dia, -30m, "Cantina Ficticia 01", TipoDeTransacao.Comum),
            new(dia, -20m, "Cantina Ficticia 02", TipoDeTransacao.Comum),
            new(dia, -90m, "Pix enviado Fulano Ficticio", TipoDeTransacao.Comum),
        ];

        var sugestoes = await sugerir.ExecutarAsync(transacoes);

        assistente.Pedidos.Single().Should().NotContain("Fulano");
        sugestoes.Itens.Should().Equal(
            new SugestaoDeCategoria("Cantina Ficticia 01", "Jogos", 2, 50m), new SugestaoDeCategoria("Pix enviado Fulano Ficticio", null, 1, 90m));
        sugerir.ContarLugares(transacoes).Should().Be(2);
    }

    private sealed class PreferenciasFixas(bool ligado) : IRepositorioDePreferencias
    {
        public Task<PreferenciasDaIa> ObterAsync(CancellationToken cancelamento = default) => Task.FromResult(new PreferenciasDaIa(ligado));

        public Task DefinirAsync(PreferenciasDaIa preferencias, CancellationToken cancelamento = default) => Task.CompletedTask;
    }

    [Theory]
    [InlineData(false, 0)]
    [InlineData(true, 1)]
    public async Task Ao_importar_a_ia_so_e_chamada_por_quem_ligou(bool ligado, int esperadas)
    {
        var assistente = new AssistenteFalso("{\"sugestoes\":[{\"descricao\":\"Pagamento XPTO\",\"categoria\":\"Jogos\"}]}");
        var aoImportar = new SugerirAoImportar(new PreferenciasFixas(ligado), new SugerirCategorias(assistente, new MemoriaDoAssistente(), Categorizador.Padrao));

        (await aoImportar.ExecutarAsync(Transacoes)).Should().Be(new SugestoesAoImportar(ligado, 1, esperadas));
        assistente.Pedidos.Should().HaveCount(esperadas);
    }

    private static readonly Transacao[] DeDoisMeses =
    [
        .. Transacoes,
        new(new DateOnly(2026, 11, 4), -20m, "Pagamento ZYXW", TipoDeTransacao.Comum),
        new(new DateOnly(2026, 11, 9), -15m, "Pagamento ZYXW", TipoDeTransacao.Comum),
    ];

    [Fact]
    public void Lista_os_meses_com_gasto_sem_categoria_do_mais_novo_para_o_mais_antigo()
    {
        var meses = new SugerirCategorias(new AssistenteFalso(null), new MemoriaDoAssistente(), Categorizador.Padrao).MesesSemCategoria(DeDoisMeses);

        meses.Should().Equal(new MesSemCategoria(2026, 11, 2), new MesSemCategoria(2026, 10, 1));
    }

    [Fact]
    public async Task Com_um_mes_escolhido_so_ele_vai_para_a_ia()
    {
        var assistente = new AssistenteFalso("{\"sugestoes\":[]}");

        await new SugerirCategorias(assistente, new MemoriaDoAssistente(), Categorizador.Padrao)
            .ExecutarAsync(DeDoisMeses, new MesDeReferencia(2026, 11));

        assistente.Pedidos.Single().Should().Contain("Pagamento ZYXW").And.NotContain("Pagamento XPTO");
    }
}
