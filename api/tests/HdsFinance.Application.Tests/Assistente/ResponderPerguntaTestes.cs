using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Assistente;
using HdsFinance.Domain;
using Microsoft.Extensions.Time.Testing;

namespace HdsFinance.Application.Tests.Assistente;

public class ResponderPerguntaTestes
{
    private static readonly IReadOnlyList<ResumoMensal> Meses = ResumoMensal.PorMes(
    [
        new(new DateOnly(2026, 9, 5), -100m, "Supermercado Exemplo", TipoDeTransacao.Comum),
        new(new DateOnly(2026, 10, 5), -200m, "Supermercado Exemplo", TipoDeTransacao.Comum),
        new(new DateOnly(2026, 10, 6), -80m, "Uber", TipoDeTransacao.Comum),
    ]);

    private static async Task<string> PerguntarAsync(string? resposta, string pergunta = "quanto gastei?") =>
        (await new ResponderPergunta(new AssistenteFalso(resposta), new MemoriaDoAssistente(), new FakeTimeProvider(new DateTimeOffset(2026, 11, 26, 12, 0, 0, TimeSpan.Zero)))
            .ExecutarAsync(new HistoricoConsultado(Meses, null, []), pergunta)).Texto;

    private static Recorrente Mensal(string nome, string categoria, decimal valor, OrigemDaRecorrente origem = OrigemDaRecorrente.Confirmada) =>
        new(nome, categoria, valor, 5, SituacaoDaRecorrente.Pendente, null) { Origem = origem };

    [Fact]
    public void Assinaturas_somam_so_as_confirmadas_e_contam_as_que_esperam_resposta()
    {
        var resposta = ResponderPergunta.Assinaturas(
        [
            Mensal("Spotify", "Streaming de música", 20m), Mensal("Netflix", "Streaming de vídeo", 40m), Mensal("Aluguel", "Aluguel e condomínio", 900m),
            Mensal("Deezer", "Streaming de música", 10m, OrigemDaRecorrente.Sugerida),
        ]);

        resposta.Itens.Select(i => i.Nome).Should().Equal("Netflix", "Spotify");
        resposta.Texto.Should().Contain("2 assinaturas: R$ 60,00 por mês, R$ 720,00 em um ano").And.Contain("Mais 1 cobrança");
        resposta.EmTexto().Should().EndWith("Spotify: R$ 20,00");
    }

    [Fact]
    public void Sem_nenhuma_confirmada_mostra_as_sugeridas_como_palpite() =>
        ResponderPergunta.Assinaturas([Mensal("Deezer", "Streaming de música", 10m, OrigemDaRecorrente.Sugerida)]).Texto.Should().StartWith("Parece que");

    [Fact]
    public async Task Pergunta_de_assinaturas_responde_mesmo_sem_nenhuma() =>
        (await PerguntarAsync("{\"tipo\":\"assinaturas\"}")).Should().StartWith("Não achei assinaturas");

    [Fact]
    public async Task O_valor_sai_das_contas_e_nao_da_ia() =>
        (await PerguntarAsync("{\"tipo\":\"gasto\",\"nome\":\"alimentacao\",\"de\":\"2026-09\",\"ate\":\"2026-10\"}"))
            .Should().Be("Alimentação: R$ 300,00 em setembro de 2026 a outubro de 2026.");

    [Fact]
    public async Task Resumo_do_mes() =>
        (await PerguntarAsync("{\"tipo\":\"resumo\",\"de\":\"2026-10\",\"ate\":\"2026-10\"}"))
            .Should().Contain("saiu R$ 280,00");

    [Fact]
    public async Task Onde_mais_gastou() =>
        (await PerguntarAsync("{\"tipo\":\"maiores\",\"de\":\"2026-10\",\"ate\":\"2026-10\"}"))
            .Should().Contain("1. Supermercado: R$ 200,00");

    [Theory]
    [InlineData("{\"tipo\":\"gasto\",\"nome\":\"Inventada\"}")]
    [InlineData("{\"tipo\":\"nenhuma\"}")]
    [InlineData("lixo")]
    public async Task O_que_nao_da_para_responder_vira_exemplo(string resposta) =>
        (await PerguntarAsync(resposta)).Should().Be(ResponderPergunta.NaoEntendi);

    [Fact]
    public async Task Sem_ia_avisa() => (await PerguntarAsync(null)).Should().Be(ResponderPergunta.SemIa);

    [Fact]
    public async Task Periodo_sem_dados_avisa() =>
        (await PerguntarAsync("{\"tipo\":\"resumo\",\"de\":\"2020-01\",\"ate\":\"2020-01\"}")).Should().Contain("Não há extratos");
}
