using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class ResumoDaSemanaTestes
{
    // Segunda-feira: a semana resumida é a anterior, de 30/11 (segunda) a 06/12 (domingo).
    private static readonly DateOnly Segunda = new(2026, 12, 7);

    [Fact]
    public void Resume_a_semana_que_terminou_no_domingo_e_compara_com_a_anterior()
    {
        Transacao[] transacoes =
        [
            new(new DateOnly(2026, 11, 25), -80m, "Mercado Exemplo", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 11, 29), -20m, "Uber", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 11, 30), -150m, "Mercado Exemplo", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 12, 2), -60m, "Restaurante Exemplo", TipoDeTransacao.CompraNoCartao),
            new(new DateOnly(2026, 12, 3), -70m, "Mercado Exemplo", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 12, 4), 5000m, "Salario", TipoDeTransacao.Comum),
            new(new DateOnly(2026, 12, 4), -2000m, "Aplicacao CDB", TipoDeTransacao.MovimentacaoDeInvestimento),
            new(new DateOnly(2026, 12, 5), -999m, "Escondida", TipoDeTransacao.Comum) { Oculta = true },
            new(new DateOnly(2026, 12, 7), -40m, "Hoje não entra", TipoDeTransacao.Comum),
        ];
        var regras = new Categorizador([new RegraDeCategoria("Mercado", ["mercado"])]);

        var resumo = ResumoDaSemana.Calcular(transacoes, regras, Segunda);

        resumo.Should().Be(new ResumoDaSemana(
            new DateOnly(2026, 11, 30), new DateOnly(2026, 12, 6), 280m, 100m, 3,
            new GastoDaSemana("Mercado Exemplo", 150m), new GastoDaSemana("Mercado", 220m)));
    }

    [Fact]
    public void Semana_sem_gasto_nao_tem_maior_gasto()
    {
        var resumo = ResumoDaSemana.Calcular([], Categorizador.Padrao, new DateOnly(2026, 12, 9));

        resumo.Inicio.Should().Be(new DateOnly(2026, 11, 30));
        resumo.Gasto.Should().Be(0m);
        resumo.MaiorGasto.Should().BeNull();
        resumo.CategoriaQueMaisGastou.Should().BeNull();
    }
}
