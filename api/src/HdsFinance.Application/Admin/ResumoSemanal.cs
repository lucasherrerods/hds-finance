using HdsFinance.Application.Assistente;
using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

/// <summary>Porta: CDI, IPCA e Selic de uma fonte pública. Nulo quando a fonte não responde: as telas seguem sem eles.</summary>
public interface IFonteDeIndices
{
    Task<IndicesEconomicos?> ConsultarAsync(CancellationToken cancelamento = default);
}

/// <summary>O que vai no e-mail de segunda: a semana que passou, como o mês está indo e os índices.</summary>
public sealed record ResumoSemanal(ResumoDaSemana Semana, ProjecaoDoMes? Projecao, IndicesEconomicos? Indices);

/// <summary>Porta: entrega o resumo da semana ao admin.</summary>
public interface INotificadorSemanal
{
    Task<ResultadoDoEnvio> EnviarAsync(ResumoSemanal resumo, IReadOnlyList<string> linhas, CancellationToken cancelamento = default);
}

/// <summary>
/// Resumo semanal da área admin, pedido toda segunda por um agendador de fora (a api pode estar dormindo).
/// Vai por e-mail e, se configurado, pelo Telegram; basta um dos dois entregar. As provisórias do atalho contam:
/// são gastos que já aconteceram e o extrato ainda não trouxe.
/// </summary>
public sealed class EnviarResumoSemanal(
    FecharMes fechar,
    ConsultarHistorico consultar,
    INotificadorSemanal notificador,
    TimeProvider tempo,
    Categorizador? categorizador = null,
    IMensageiro? mensageiro = null,
    IFonteDeIndices? indices = null)
{
    public async Task<ResultadoDoEnvio> ExecutarAsync(CancellationToken cancelamento = default)
    {
        var hoje = DateOnly.FromDateTime(tempo.GetLocalNow().DateTime);
        var transacoes = await fechar.TransacoesAsync(cancelamento);
        var historico = await consultar.ExecutarAsync(cancelamento);
        var resumo = new ResumoSemanal(
            ResumoDaSemana.Calcular(transacoes, categorizador ?? Categorizador.Padrao, hoje), historico.Projecao,
            indices is null ? null : await indices.ConsultarAsync(cancelamento));
        var linhas = TextoDoResumoSemanal.Linhas(resumo);

        var porEmail = await notificador.EnviarAsync(resumo, linhas, cancelamento);
        var porMensagem = mensageiro is { Configurado: true } && await mensageiro.EnviarTextoAsync(string.Join('\n', linhas), cancelamento);
        return porMensagem ? new ResultadoDoEnvio.Enviado() : porEmail;
    }
}

/// <summary>O resumo da semana em frases curtas, as mesmas no e-mail e no Telegram.</summary>
public static class TextoDoResumoSemanal
{
    public static string Assunto(ResumoDaSemana semana) => $"Sua semana de {semana.Inicio:dd/MM} a {semana.Fim:dd/MM}";

    public static IReadOnlyList<string> Linhas(ResumoSemanal resumo)
    {
        var semana = resumo.Semana;
        var linhas = new List<string> { Assunto(semana) };

        if (semana.Compras == 0)
        {
            linhas.Add("Nenhum gasto na semana.");
        }
        else
        {
            linhas.Add($"Gastou {Formato.Moeda(semana.Gasto)} em {semana.Compras} {(semana.Compras == 1 ? "compra" : "compras")}{Comparacao(semana)}.");
            if (semana.MaiorGasto is { } maior)
            {
                linhas.Add($"Maior gasto: {maior.Nome}, {Formato.Moeda(maior.Valor)}.");
            }

            if (semana.CategoriaQueMaisGastou is { } categoria)
            {
                linhas.Add($"Categoria que mais levou: {categoria.Nome}, {Formato.Moeda(categoria.Valor)}.");
            }
        }

        if (resumo.Projecao is { } projecao)
        {
            linhas.Add(projecao.Livre >= 0
                ? $"Livre até o fim do mês: {Formato.Moeda(projecao.Livre)}, {Formato.Moeda(projecao.LivrePorDia)} por dia nos {projecao.DiasQueFaltam} dias que faltam."
                : $"O mês já passou {Formato.Moeda(-projecao.Livre)} do livre.");
        }

        if (resumo.Indices is { CdiNoMes: { } cdi } indices)
        {
            var ipca = indices.IpcaNoMes is { } i ? $", IPCA de {Formato.Mes(i.Mes)}: {Percentual(i.Percentual)}" : string.Empty;
            linhas.Add($"CDI de {Formato.Mes(cdi.Mes)}: {Percentual(cdi.Percentual)}{ipca}.");
        }

        return linhas;
    }

    private static string Comparacao(ResumoDaSemana semana)
    {
        if (semana.GastoDaSemanaAnterior <= 0)
        {
            return string.Empty;
        }

        var diferenca = semana.Gasto - semana.GastoDaSemanaAnterior;
        return diferenca == 0
            ? ", igual à semana anterior"
            : $", {Formato.Moeda(Math.Abs(diferenca))} {(diferenca > 0 ? "a mais" : "a menos")} que na semana anterior";
    }

    private static string Percentual(decimal valor) => $"{valor.ToString("0.00", System.Globalization.CultureInfo.GetCultureInfo("pt-BR"))}%";
}
