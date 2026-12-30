using HdsFinance.Application.Extratos;
using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

/// <summary>Quando a conta é avisada no celular: um limite perto do fim ou estourado, a manhã, o dia, a fatura para vencer, a semana que passou e o mês fechado.</summary>
public sealed class AvisosDaConta(
    NotificarAparelhos notificar,
    IRepositorioDeTransacoes transacoes,
    IRepositorioDeOrcamentos orcamentos,
    IRepositorioDeRecorrentes recorrentes,
    IRegistroDeAvisos enviados,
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

    private DateOnly Hoje => DateOnly.FromDateTime(tempo.GetLocalNow().DateTime);

    private const int HoraDaManha = 7;
    private const int HoraDaNoite = 19;
    private const int DiasSemExtrato = 3;
    private const int DiasAntesDaFatura = 3;

    /// <summary>
    /// O aviso que cabe na hora em que o agendador chegou, uma vez por dia cada um. O agendador do GitHub atrasa horas,
    /// então a noite vai até a manhã seguinte e, depois da meia-noite, o dia do aviso é o de ontem.
    /// </summary>
    public async Task DaHoraAsync(CancellationToken cancelamento = default)
    {
        var hora = tempo.GetLocalNow().Hour;
        if (hora < HoraDaManha)
        {
            await DiaAsync(Hoje.AddDays(-1), cancelamento);
            return;
        }

        await (hora < HoraDaNoite ? ManhaAsync(cancelamento) : DiaAsync(Hoje, cancelamento));
        await FaturaAsync(cancelamento);
    }

    /// <summary>
    /// Uma vez nos três dias antes e outra no dia do vencimento, enquanto o pagamento não aparece na conta.
    /// A fatura aberta fica de fora: o vencimento dela é só previsto.
    /// </summary>
    private async Task FaturaAsync(CancellationToken cancelamento)
    {
        if (!await notificar.TemAparelhoAsync(cancelamento))
        {
            return;
        }

        var ultimo = (await enviados.ListarAsync(cancelamento)).FirstOrDefault(e => e.Tipo == TipoDeAviso.Fatura)?.Dia;
        if (ultimo >= Hoje)
        {
            return;
        }

        var paraVencer = FaturaDoHistorico.Listar(await transacoes.ListarAsync(cancelamento), categorizador)
            .Where(f => !f.Aberta && f.Paga == false && f.Vencimento >= Hoje && f.Vencimento <= Hoje.AddDays(DiasAntesDaFatura))
            .Where(f => f.Vencimento == Hoje || ultimo is null || ultimo < f.Vencimento.AddDays(-DiasAntesDaFatura));
        foreach (var fatura in paraVencer)
        {
            if (await notificar.EnviarAsync(TextoDosAvisos.Fatura(fatura.Banco, fatura.Vencimento.DayNumber - Hoje.DayNumber), cancelamento))
            {
                await enviados.MarcarAsync(new AvisoEnviado(TipoDeAviso.Fatura, Hoje), cancelamento);
            }
        }
    }

    private Task ManhaAsync(CancellationToken cancelamento) => UmaVezAsync(
        TipoDeAviso.Manha,
        Hoje,
        async (guardadas, definidas) => TextoDosAvisos.Manha(
            ComecoDoDia.Calcular(guardadas, categorizador, definidas, Hoje),
            await DiasSemExtratoAsync(cancelamento)),
        cancelamento);

    private Task DiaAsync(DateOnly dia, CancellationToken cancelamento) => UmaVezAsync(
        TipoDeAviso.Dia,
        dia,
        (guardadas, definidas) => Task.FromResult(
            TextoDosAvisos.Dia(ResumoDoDia.Calcular(guardadas, categorizador, definidas, dia), foiOntem: dia != Hoje)),
        cancelamento);

    /// <summary>Conta sem nenhuma transação não tem o que contar. Só marca o que chegou, para tentar de novo na próxima.</summary>
    private async Task UmaVezAsync(
        TipoDeAviso tipo, DateOnly dia, Func<IReadOnlyList<Transacao>, IReadOnlyList<RecorrenteDefinida>, Task<Aviso>> montar, CancellationToken cancelamento)
    {
        if (!await notificar.TemAparelhoAsync(cancelamento)
            || (await enviados.ListarAsync(cancelamento)).Any(e => e.Tipo == tipo && e.Dia >= dia))
        {
            return;
        }

        var guardadas = FecharMes.Preparar(await transacoes.ListarAsync(cancelamento));
        if (guardadas.Count > 0
            && await notificar.EnviarAsync(await montar(guardadas, await recorrentes.ListarAsync(cancelamento)), cancelamento))
        {
            await enviados.MarcarAsync(new AvisoEnviado(tipo, dia), cancelamento);
        }
    }

    private async Task<int?> DiasSemExtratoAsync(CancellationToken cancelamento) =>
        (await registro.CoberturaAsync(cancelamento: cancelamento)).CobertoAte is { } ate && Hoje.DayNumber - ate.DayNumber is var dias and >= DiasSemExtrato
            ? dias
            : null;

    /// <summary>A conexão com o banco parou de um jeito que só a pessoa resolve.</summary>
    public async Task BancoAsync(CancellationToken cancelamento = default)
    {
        if (await notificar.TemAparelhoAsync(cancelamento))
        {
            await notificar.EnviarAsync(TextoDosAvisos.Banco, cancelamento);
        }
    }

    public async Task SemanaAsync(CancellationToken cancelamento = default)
    {
        if (!await notificar.TemAparelhoAsync(cancelamento))
        {
            return;
        }

        var guardadas = FecharMes.Preparar(await transacoes.ListarAsync(cancelamento));
        if (TextoDosAvisos.Semana(ResumoDaSemana.Calcular(guardadas, categorizador, Hoje)) is { } aviso)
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
        if (!await notificar.TemAparelhoAsync(cancelamento))
        {
            return;
        }

        if (recebeEmail)
        {
            if (fechamento is ResultadoDoFechamento.Enviado enviado)
            {
                await notificar.EnviarAsync(TextoDosAvisos.Fechamento(enviado.Mes), cancelamento);
            }

            return;
        }

        if (MesDeReferencia.UltimoCompleto((await registro.CoberturaAsync(cancelamento: cancelamento)).CobertoAte) is { } mes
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

    private const int ContasPeloNome = 2;

    public static readonly Aviso Banco = new("Conexão com o banco parou", "Seus dados não estão mais chegando sozinhos. Toque para ver o que fazer.", "/painel");

    public static Aviso Fatura(Banco banco, int dias) => new(
        dias switch
        {
            0 => "Fatura vence hoje",
            1 => "Fatura vence amanhã",
            _ => $"Fatura vence em {dias} dias",
        },
        $"O pagamento da fatura do {banco} ainda não apareceu na conta.",
        "/painel/cartao");

    /// <summary>Os dias sem extrato só vêm quando já passou da hora de incluir um.</summary>
    public static Aviso Manha(ComecoDoDia dia, int? diasSemExtrato = null)
    {
        var frases = new List<string> { DoMes(dia) };
        if (dia.ContasDeHoje.Count > 0)
        {
            frases.Add($"Hoje costuma cair: {Nomes(dia.ContasDeHoje)}.");
        }

        if (diasSemExtrato is { } dias)
        {
            frases.Add($"Seu último extrato tem {dias} dias: inclua um novo para os números ficarem certos.");
        }

        return new Aviso("Bom dia", string.Join(' ', frases), "/painel");
    }

    private static string DoMes(ComecoDoDia dia)
    {
        var mes = Formato.Mes(dia.Mes).Split(' ')[0];
        var faltam = dia.DiasQueFaltam switch
        {
            0 => "hoje é o último dia",
            1 => "falta 1 dia",
            _ => $"faltam {dia.DiasQueFaltam} dias",
        };
        return dia.PercentualUsado switch
        {
            null => $"Nenhum movimento em {mes} ainda.",
            >= 100 => $"Você já usou tudo o que {mes} deixava gastar, e {faltam}.",
            _ => $"Você usou {dia.PercentualUsado}% do que {mes} deixa gastar, e {faltam}.",
        };
    }

    public static Aviso Dia(ResumoDoDia dia, bool foiOntem = false)
    {
        var (quando, seguinte) = foiOntem ? ("ontem", "Hoje") : ("hoje", "Amanhã");
        var frases = new List<string>
        {
            dia.Compras > 0
                ? $"{Compras(dia.Compras)} {(dia.SoDoAtalho ? "no Apple Pay " : string.Empty)}{quando}{DoLimite(dia.PercentualDoLimite)}."
                : $"Nenhum gasto anotado {quando}.",
        };
        if (dia.ContasDeAmanha.Count > 0)
        {
            frases.Add($"{seguinte} costuma cair: {Nomes(dia.ContasDeAmanha)}.");
        }

        return new Aviso("Seu dia", string.Join(' ', frases), "/painel");
    }

    private static string DoLimite(int? percentual) => percentual switch
    {
        null => string.Empty,
        > 100 => ", acima do que dava para gastar",
        _ => $", {percentual}% do que dava para gastar",
    };

    private static string Nomes(IReadOnlyList<string> contas) => contas.Count <= ContasPeloNome
        ? string.Join(" e ", contas)
        : $"{string.Join(", ", contas.Take(ContasPeloNome))} e mais {contas.Count - ContasPeloNome}";

    private static string Compras(int quantas) => quantas == 1 ? "1 compra" : $"{quantas} compras";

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

        var compras = Compras(semana.Compras);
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
