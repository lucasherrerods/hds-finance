using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Assistente;
using HdsFinance.Domain;
using Microsoft.Extensions.Time.Testing;

namespace HdsFinance.Application.Tests.Assistente;

public class ConselhoTestes
{
    private const string QuerConselho = "{\"tipo\":\"conselho\"}";
    private const string Pergunta = "esse mês pesou em comida e ainda vêm os presentes, o que me recomenda?";

    private static readonly HistoricoConsultado Historico = new(
        ResumoMensal.PorMes(
        [
            new(new DateOnly(2026, 10, 1), 3000m, "Salario Exemplo", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 10, 5), -1000m, "Supermercado Exemplo", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 10, 6), -200m, "Uber", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 11, 5), -1500m, "Supermercado Exemplo", TipoDeTransacao.Comum),
        ]),
        null,
        [])
    {
        Recorrentes = [new Recorrente("Assinatura Secreta", "Streaming de vídeo", 40m, 10, SituacaoDaRecorrente.Paga, 40m)],
    };

    private static async Task<(string Resposta, AssistenteEmFila Ia)> PerguntarAsync(string? conselho, params MensagemDaConversa[] anteriores)
    {
        var ia = new AssistenteEmFila(QuerConselho, conselho);
        var responder = new ResponderPergunta(ia, new MemoriaDoAssistente(), new FakeTimeProvider(new DateTimeOffset(2026, 11, 26, 12, 0, 0, TimeSpan.Zero)));
        return ((await responder.ExecutarAsync(Historico, Pergunta, anteriores)).Texto, ia);
    }

    [Fact]
    public async Task As_contas_das_metas_sao_do_sistema()
    {
        var (resposta, _) = await PerguntarAsync(
            "{\"texto\":\"Segure a comida.\",\"metas\":[{\"nome\":\"alimentacao\",\"valor\":800},{\"nome\":\"Presentes\",\"valor\":300}]}");

        resposta.Should().StartWith("Segure a comida.")
            .And.Contain($"Alimentação: até {Formato.Moeda(800m)} (costume: {Formato.Moeda(1000m)})")
            .And.Contain($"Presentes: reservar {Formato.Moeda(300m)}")
            // 800 de comida, 200 de transporte, que ficou sem meta, e 300 de presentes.
            .And.Contain(Formato.Moeda(1300m))
            .And.Contain($"sobrariam {Formato.Moeda(1700m)}");
    }

    [Fact]
    public async Task Frase_com_valor_inventado_sai()
    {
        var (resposta, _) = await PerguntarAsync("{\"texto\":\"Comida somou R$ 1.500,00. Você desperdiçou R$ 777,00 em lanches. Planeje os presentes.\",\"metas\":[]}");

        resposta.Should().Contain("1.500,00").And.Contain("Planeje os presentes.").And.NotContain("777");
    }

    [Fact]
    public async Task Categoria_dentro_de_um_grupo_nao_vira_meta_para_nao_contar_duas_vezes()
    {
        var (resposta, _) = await PerguntarAsync("{\"texto\":\"Segure a comida.\",\"metas\":[{\"nome\":\"Supermercado\",\"valor\":500},{\"nome\":\"Lazer\",\"valor\":-5}]}");

        resposta.Should().Be("Segure a comida.");
    }

    [Fact]
    public async Task Para_a_ia_vao_totais_e_a_conversa_mas_nunca_descricoes()
    {
        var (_, ia) = await PerguntarAsync("{\"texto\":\"Ok.\"}", new MensagemDaConversa(true, "quero guardar mais"));

        ia.Pedidos.Should().HaveCount(2).And.OnlyContain(p => p.Contains("quero guardar mais") && p.Contains(Pergunta));
        ia.Pedidos[1].Should().Contain("Alimentação").And.Contain("1.500,00");
        ia.Pedidos.Should().NotContain(p => p.Contains("Secreta") || p.Contains("Exemplo") || p.Contains("Uber"));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("lixo")]
    [InlineData("[]")]
    [InlineData("{\"texto\":\"Corte R$ 777,00.\",\"metas\":\"x\"}")]
    public async Task Sem_conselho_aproveitavel_avisa(string? conselho) =>
        (await PerguntarAsync(conselho)).Resposta.Should().Be(Conselho.SemConselho);

    [Fact]
    public async Task So_as_ultimas_mensagens_vao_para_a_ia()
    {
        var anteriores = Enumerable.Range(1, 20).Select(i => new MensagemDaConversa(i % 2 == 1, $"mensagem-{i}.")).ToArray();

        var (_, ia) = await PerguntarAsync("{\"texto\":\"Ok.\"}", anteriores);

        ia.Pedidos[0].Should().Contain("mensagem-20.").And.NotContain("mensagem-1.").And.NotContain("mensagem-14.");
    }
}
