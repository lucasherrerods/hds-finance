using HdsFinance.Application.Extratos;
using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

/// <summary>Quando a conta é avisada no celular: um limite perto do fim ou estourado, a semana que passou e o mês fechado.</summary>
public sealed class AvisosDaConta(
    NotificarAparelhos notificar,
    IRepositorioDeTransacoes transacoes,
    IRepositorioDeOrcamentos orcamentos,
    IRegistroDoAdmin registro,
    Categorizador categorizador,
    TimeProvider tempo)
{
    /// <summary>Compara o mês sem e com a compra nova: só avisa a compra que fez o grupo passar de 80% ou de 100%.</summary>
    public async Task OrcamentoAsync(IReadOnlyList<Transacao> antes, Transacao nova, CancellationToken cancelamento = default)
    {
        if (!await notificar.TemAparelhoAsync(cancelamento))
        {
            return;
        }

        var limites = await orcamentos.ListarAsync(cancelamento);
        var mes = MesDeReferencia.De(nova.Data);
        IReadOnlyList<OrcamentoDoGrupo> Acompanhar(IEnumerable<Transacao> guardadas) =>
            Orcamento.Acompanhar(limites, FecharMes.Preparar(guardadas), categorizador, mes);

        foreach (var grupo in Orcamento.QuePioraram(Acompanhar(antes), Acompanhar([.. antes, nova])))
        {
            await notificar.EnviarAsync(TextoDosAvisos.Orcamento(grupo), cancelamento);
        }
    }

    public async Task SemanaAsync(CancellationToken cancelamento = default)
    {
        if (!await notificar.TemAparelhoAsync(cancelamento))
        {
            return;
        }

        var hoje = DateOnly.FromDateTime(tempo.GetLocalNow().DateTime);
        var guardadas = FecharMes.Preparar(await transacoes.ListarAsync(cancelamento));
        if (TextoDosAvisos.Semana(ResumoDaSemana.Calcular(guardadas, categorizador, hoje)) is { } aviso)
        {
            await notificar.EnviarAsync(aviso, cancelamento);
        }
    }

    /// <summary>
    /// Na conta do dono, acompanha o e-mail: só avisa quando ele saiu. Nas outras, que não recebem e-mail,
    /// avisa o último mês completo uma vez só.
    /// </summary>
    public async Task FechamentoAsync(ResultadoDoFechamento? fechamento, bool recebeEmail, CancellationToken cancelamento = default)
    {
        if (recebeEmail)
        {
            if (fechamento is ResultadoDoFechamento.Enviado enviado)
            {
                await notificar.EnviarAsync(TextoDosAvisos.Fechamento(enviado.Mes), cancelamento);
            }

            return;
        }

        if (MesDeReferencia.UltimoCompleto((await registro.CoberturaAsync(cancelamento)).CobertoAte) is { } mes
            && !await registro.JaEnviadoAsync(mes, cancelamento)
            && await notificar.EnviarAsync(TextoDosAvisos.Fechamento(mes), cancelamento))
        {
            await registro.MarcarEnviadoAsync(mes, tempo.GetUtcNow(), cancelamento);
        }
    }
}

/// <summary>Os textos aparecem na tela bloqueada, então falam em porcentagem e nunca em reais.</summary>
public static class TextoDosAvisos
{
    public static Aviso Orcamento(OrcamentoDoGrupo grupo) => grupo.Situacao == SituacaoDoOrcamento.Estourou
        ? new Aviso("Limite estourado", $"{grupo.Grupo} chegou ao limite do mês.", "/painel")
        : new Aviso("Limite perto do fim", $"{grupo.Grupo} passou de 80% do limite do mês.", "/painel");

    public static Aviso Fechamento(MesDeReferencia mes) =>
        new("Fechamento pronto", $"O mês de {Formato.Mes(mes)} está completo. Toque para ver o relatório.", "/painel/relatorio");

    /// <summary>Nulo quando não houve gasto em nenhuma das duas semanas: não há o que contar.</summary>
    public static Aviso? Semana(ResumoDaSemana semana) => semana.Compras == 0 && semana.GastoDaSemanaAnterior <= 0
        ? null
        : new Aviso(TextoDoResumoSemanal.Assunto(semana), TextoDaSemana(semana), "/painel");

    private static string TextoDaSemana(ResumoDaSemana semana)
    {
        if (semana.Compras == 0)
        {
            return "Nenhum gasto na semana.";
        }

        var compras = semana.Compras == 1 ? "1 compra" : $"{semana.Compras} compras";
        if (semana.GastoDaSemanaAnterior <= 0)
        {
            return $"{compras} na semana. Toque para ver.";
        }

        var variacao = Math.Round((semana.Gasto - semana.GastoDaSemanaAnterior) / semana.GastoDaSemanaAnterior * 100, MidpointRounding.AwayFromZero);
        return variacao == 0
            ? $"{compras}, quase o mesmo gasto da semana anterior."
            : $"{compras}, gasto {Math.Abs(variacao):0}% {(variacao > 0 ? "maior" : "menor")} que na semana anterior.";
    }
}
