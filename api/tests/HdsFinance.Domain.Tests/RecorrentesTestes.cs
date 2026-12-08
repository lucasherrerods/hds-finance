using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class RecorrentesTestes
{
    private static readonly MesDeReferencia Novembro = new(2026, 11);

    private static Transacao Gasto(int mes, int dia, decimal valor, string descricao) =>
        new(new DateOnly(2026, mes, dia), -valor, descricao, TipoDeTransacao.Comum);

    private static IReadOnlyList<Recorrente> Detectar(params Transacao[] transacoes) =>
        Recorrentes.Detectar(transacoes, Categorizador.Padrao, Novembro);

    [Fact]
    public void Acha_o_que_se_repete_todo_mes_com_valor_parecido()
    {
        var recorrentes = Detectar(Gasto(8, 9, 12.90m, "EBN SPOTIFY"), Gasto(9, 9, 12.90m, "EBN SPOTIFY"), Gasto(10, 9, 12.90m, "EBN SPOTIFY"));

        recorrentes.Should().ContainSingle().Which.Should().Be(
            new Recorrente("EBN SPOTIFY", "Streaming de música", 12.90m, 9, SituacaoDaRecorrente.Pendente, null));
    }

    [Fact]
    public void Paga_no_mes_e_mais_cara_quando_o_valor_subiu()
    {
        var recorrentes = Detectar(
            Gasto(8, 5, 117m, "Pix enviado Fabio"), Gasto(9, 5, 117m, "Pix enviado Fabio"), Gasto(10, 5, 125m, "Pix enviado Fabio"), Gasto(11, 8, 152.50m, "Pix enviado Fabio"),
            Gasto(9, 9, 12.90m, "EBN SPOTIFY"), Gasto(10, 9, 12.90m, "EBN SPOTIFY"), Gasto(11, 9, 12.90m, "EBN SPOTIFY"));

        recorrentes.Select(r => (r.Descricao, r.Situacao)).Should().Equal(
            ("Pix enviado Fabio", SituacaoDaRecorrente.MaisCara), ("EBN SPOTIFY", SituacaoDaRecorrente.Paga));
    }

    [Fact]
    public void Ignora_gasto_de_varias_vezes_no_mes_valor_que_varia_muito_parcela_e_o_que_parou()
    {
        var recorrentes = Detectar(
            Gasto(9, 1, 3.65m, "Rodoanel Pedagio"), Gasto(9, 2, 3.65m, "Rodoanel Pedagio"), Gasto(9, 3, 3.65m, "Rodoanel Pedagio"),
            Gasto(10, 1, 3.65m, "Rodoanel Pedagio"), Gasto(10, 2, 3.65m, "Rodoanel Pedagio"), Gasto(11, 1, 3.65m, "Rodoanel Pedagio"),
            Gasto(8, 3, 20m, "Mercado Exemplo"), Gasto(9, 3, 200m, "Mercado Exemplo"), Gasto(10, 3, 90m, "Mercado Exemplo"),
            Gasto(8, 9, 30m, "LITE VivoEasy (Parcela 01 de 12)"), Gasto(9, 9, 30m, "LITE VivoEasy (Parcela 01 de 12)"), Gasto(10, 9, 30m, "LITE VivoEasy (Parcela 01 de 12)"),
            Gasto(5, 2, 50m, "Academia Antiga"), Gasto(6, 2, 50m, "Academia Antiga"), Gasto(7, 2, 50m, "Academia Antiga"));

        recorrentes.Should().BeEmpty();
    }

    private static string Categoria(string descricao) =>
        Categorizador.Padrao.Categorizar(new Transacao(new DateOnly(2026, 11, 1), -1m, descricao, TipoDeTransacao.Comum));

    private static readonly Transacao[] Spotify =
        [Gasto(8, 9, 12.90m, "EBN SPOTIFY"), Gasto(9, 9, 12.90m, "EBN SPOTIFY"), Gasto(10, 9, 12.90m, "EBN SPOTIFY")];

    [Fact]
    public void O_que_a_pessoa_nao_respondeu_continua_sugerido()
    {
        Recorrentes.Detectar(Spotify, Categorizador.Padrao, Novembro, []).Single().Origem.Should().Be(OrigemDaRecorrente.Sugerida);
    }

    [Fact]
    public void Ignorada_some_da_lista_mesmo_com_outra_caixa_na_descricao()
    {
        var recorrentes = Recorrentes.Detectar(Spotify, Categorizador.Padrao, Novembro, [new RecorrenteDefinida("ebn spotify", Ignorada: true)]);

        recorrentes.Should().BeEmpty();
    }

    [Fact]
    public void Confirmada_perde_a_marca_de_sugestao_e_o_valor_e_o_dia_definidos_vencem()
    {
        var transacoes = Spotify.Append(Gasto(11, 9, 14.90m, "EBN SPOTIFY")).ToArray();

        var recorrente = Recorrentes.Detectar(transacoes, Categorizador.Padrao, Novembro, [new RecorrenteDefinida("EBN SPOTIFY", false, 14.90m, 10)]).Single();

        recorrente.Should().Be(new Recorrente("EBN SPOTIFY", "Streaming de música", 14.90m, 10, SituacaoDaRecorrente.Paga, 14.90m) { Origem = OrigemDaRecorrente.Confirmada });
    }

    [Fact]
    public void Adicionada_pela_pessoa_entra_mesmo_sem_repetir_e_fica_paga_quando_aparece_no_mes()
    {
        var definidas = new[]
        {
            new RecorrenteDefinida("Aluguel Exemplo", false, 1500m, 5),
            new RecorrenteDefinida("Academia Nova", false, 99.90m, 20),
        };

        var recorrentes = Recorrentes.Detectar([Gasto(11, 5, 1500m, "Aluguel Exemplo")], Categorizador.Padrao, Novembro, definidas);

        recorrentes.Should().Equal(
            new Recorrente("Aluguel Exemplo", "Aluguel e condomínio", 1500m, 5, SituacaoDaRecorrente.Paga, 1500m) { Origem = OrigemDaRecorrente.Confirmada },
            new Recorrente("Academia Nova", Categoria("Academia Nova"), 99.90m, 20, SituacaoDaRecorrente.Pendente, null) { Origem = OrigemDaRecorrente.Confirmada });
    }
}
