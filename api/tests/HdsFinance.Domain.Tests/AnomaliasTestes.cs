using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class AnomaliasTestes
{
    private static TransacaoCategorizada Gasto(int mes, int dia, decimal valor, string descricao, string categoria = "Restaurantes", string? chave = null) =>
        new(new DateOnly(2026, mes, dia), descricao, categoria, -valor) { Chave = chave ?? $"{mes}-{dia}-{descricao}-{valor}-{Guid.NewGuid()}" };

    private static List<TransacaoCategorizada> Costume() =>
    [
        Gasto(7, 3, 40m, "Restaurante A"), Gasto(7, 15, 55m, "Restaurante B"), Gasto(8, 2, 45m, "Restaurante A"),
        Gasto(8, 20, 50m, "Restaurante C"), Gasto(9, 4, 60m, "Restaurante A"), Gasto(9, 22, 42m, "Restaurante B"),
    ];

    [Fact]
    public void Gasto_muito_acima_do_costume_da_categoria_vira_anomalia()
    {
        var fora = Gasto(10, 5, 480m, "Restaurante Caro");
        var anomalias = Anomalias.Detectar([.. Costume(), fora, Gasto(10, 9, 50m, "Restaurante A")]);

        anomalias.Should().ContainSingle().Which.Should().BeEquivalentTo(new
        {
            Tipo = TipoDeAnomalia.ForaDoPadrao,
            fora.Chave,
            Categoria = "Restaurantes",
            Valor = 480m,
            Referencia = 47.5m,
        });
    }

    [Fact]
    public void Categoria_com_pouco_historico_nao_tem_padrao_para_comparar()
    {
        Anomalias.Detectar([Gasto(9, 1, 40m, "Restaurante A"), Gasto(10, 5, 900m, "Restaurante Caro")]).Should().BeEmpty();
    }

    [Fact]
    public void Diferenca_pequena_em_reais_nao_e_anomalia()
    {
        var baratos = Enumerable.Range(1, 6).Select(d => Gasto(9, d, 5m, "Padaria", "Padaria")).ToList();
        Anomalias.Detectar([.. baratos, Gasto(10, 3, 30m, "Padaria", "Padaria")]).Should().BeEmpty();
    }

    [Fact]
    public void Mesma_cobranca_duas_vezes_no_mesmo_dia_vira_possivel_duplicada()
    {
        var primeira = Gasto(10, 7, 89.9m, "Streaming Exemplo", "Assinaturas");
        var segunda = Gasto(10, 7, 89.9m, "STREAMING  EXEMPLO", "Assinaturas");

        var anomalias = Anomalias.Detectar([primeira, segunda]);

        anomalias.Should().ContainSingle().Which.Should().BeEquivalentTo(new { Tipo = TipoDeAnomalia.PossivelDuplicada, segunda.Chave });
    }

    [Fact]
    public void Cobranca_pequena_repetida_no_dia_nao_e_duplicada()
    {
        Anomalias.Detectar([Gasto(10, 7, 6m, "Cafe"), Gasto(10, 7, 6m, "Cafe")]).Should().BeEmpty();
    }

    [Fact]
    public void So_olha_o_mes_mais_recente()
    {
        var antiga = Gasto(6, 1, 900m, "Restaurante Caro");
        Anomalias.Detectar([.. Costume(), antiga, Gasto(10, 1, 50m, "Restaurante A")]).Should().BeEmpty();
    }

    [Fact]
    public void Oculta_provisoria_entrada_e_movimentacao_interna_ficam_de_fora()
    {
        var oculta = Gasto(10, 5, 480m, "Restaurante Caro") with { Oculta = true };
        var entrada = new TransacaoCategorizada(new DateOnly(2026, 10, 5), "Salario", TransacaoCategorizada.CategoriaDeEntrada, 5000m);
        var duplaInterna = new[]
        {
            new TransacaoCategorizada(new DateOnly(2026, 10, 6), "Aplicacao", TransacaoCategorizada.CategoriaDeMovimentacaoInterna, -500m) { Chave = "a" },
            new TransacaoCategorizada(new DateOnly(2026, 10, 6), "Aplicacao", TransacaoCategorizada.CategoriaDeMovimentacaoInterna, -500m) { Chave = "b" },
        };

        Anomalias.Detectar([.. Costume(), oculta, entrada, .. duplaInterna]).Should().BeEmpty();
    }
}
