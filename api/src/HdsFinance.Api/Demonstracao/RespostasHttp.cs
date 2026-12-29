using HdsFinance.Application.Acesso;
using HdsFinance.Application.Extratos;
using HdsFinance.Application.Admin;
using HdsFinance.Application.Relatorios;

namespace HdsFinance.Api.Demonstracao;

/// <summary>Único lugar que traduz os resultados dos casos de uso em respostas HTTP.</summary>
public static class RespostasHttp
{
    public static IResult De(ResultadoDoResumo resultado) => resultado switch
    {
        ResultadoDoResumo.Resumido r => Results.Ok(JsonDoResumo.De(r)),
        ResultadoDoResumo.NaoImportado { Motivo: ResultadoDaImportacao.ArquivoInvalido invalido } => Results.Problem(
            title: "Arquivo inválido",
            detail: invalido.Motivo,
            statusCode: StatusCodes.Status422UnprocessableEntity,
            extensions: new Dictionary<string, object?> { ["linha"] = invalido.Linha }),
        ResultadoDoResumo.NaoImportado { Motivo: ResultadoDaImportacao.FormatoNaoSuportado } => FormatoNaoSuportado(),
        ResultadoDoResumo.AjusteInvalido => AjusteInvalido(),
        _ => Results.Problem(statusCode: StatusCodes.Status500InternalServerError),
    };

    public static IResult AjusteInvalido() => Results.Problem(
        title: "Ajuste inválido",
        detail: "Não deu para aplicar o que você mudou. Envie o extrato de novo.",
        statusCode: StatusCodes.Status400BadRequest);

    public static IResult De(ResultadoDoRelatorio resultado) => resultado switch
    {
        ResultadoDoRelatorio.Gerado g => Results.File(
            g.Pdf, "application/pdf", $"fechamento-{g.Mes}.pdf"),
        ResultadoDoRelatorio.MesSemDados => Results.Problem(
            title: "Mês sem dados",
            detail: "O extrato não tem transações no mês pedido.",
            statusCode: StatusCodes.Status404NotFound),
        _ => Results.Problem(statusCode: StatusCodes.Status500InternalServerError),
    };

    public static IResult De(ResultadoDoAjuste resultado) => resultado switch
    {
        ResultadoDoAjuste.Ajustada => Results.NoContent(),
        ResultadoDoAjuste.CategoriaInvalida => Results.Problem(
            title: "Categoria inválida", detail: "Escolha uma das categorias da lista.", statusCode: StatusCodes.Status400BadRequest),
        _ => Results.Problem(title: "Transação não encontrada", detail: "Ela não está mais no histórico.", statusCode: StatusCodes.Status404NotFound),
    };

    public static IResult De(ResultadoDaFatura resultado) => resultado switch
    {
        ResultadoDaFatura.Importada i => Results.Ok(new
        {
            transacoesNovas = i.Novas,
            duplicadas = i.Duplicadas,
            sobras = i.Sobras.Select(s => new { s.Data, s.Descricao, s.Valor }),
        }),
        ResultadoDaFatura.Invalida i => Results.Problem(
            title: "Fatura inválida", detail: i.Motivo, statusCode: StatusCodes.Status422UnprocessableEntity),
        // O painel lê "extrato" e manda o mesmo arquivo como extrato.
        ResultadoDaFatura.ExtratoDaConta => Results.Problem(
            title: "Não é fatura", detail: "O arquivo é o extrato da conta, não uma fatura.", statusCode: StatusCodes.Status422UnprocessableEntity,
            extensions: new Dictionary<string, object?> { ["extrato"] = true }),
        _ => Results.Problem(title: "Senha necessária", detail: "A fatura tem senha, ou a senha não confere.", statusCode: StatusCodes.Status423Locked),
    };

    public static IResult De(ResultadoDaPosicao resultado) => resultado switch
    {
        ResultadoDaPosicao.Importada i => Results.Ok(new { i.Data, i.Ativos, i.SemValor, i.AbasNaoLidas }),
        ResultadoDaPosicao.NegociacoesIncluidas n => Results.Ok(new { n.Negociacoes, n.De, n.Ate }),
        ResultadoDaPosicao.Invalida i => Results.Problem(
            title: "Posição inválida", detail: i.Motivo, statusCode: StatusCodes.Status422UnprocessableEntity),
        _ => Results.Problem(statusCode: StatusCodes.Status500InternalServerError),
    };

    public static IResult De(ResultadoDaRemocao resultado) => resultado switch
    {
        ResultadoDaRemocao.Apagado a => Results.Ok(new { apagadas = a.Quantidade }),
        _ => Results.Problem(title: "Nada para apagar", detail: "Não há transações com esses dados.", statusCode: StatusCodes.Status404NotFound),
    };

    /// <summary>Na área admin o motivo vai inteiro: quem lê é o próprio admin.</summary>
    public static IResult De(ResultadoDoFechamento resultado) => resultado switch
    {
        ResultadoDoFechamento.Enviado => Results.Ok(new { mensagem = TextoDoFechamento.De(resultado) }),
        ResultadoDoFechamento.JaEnviado => Fechamento(resultado, "Já enviado", StatusCodes.Status409Conflict),
        ResultadoDoFechamento.MesIncompleto => Fechamento(resultado, "Mês incompleto", StatusCodes.Status422UnprocessableEntity),
        ResultadoDoFechamento.SemDados => Fechamento(resultado, "Mês sem dados", StatusCodes.Status404NotFound),
        _ => Fechamento(resultado, "Falha no envio", StatusCodes.Status502BadGateway),
    };

    private static IResult Fechamento(ResultadoDoFechamento resultado, string titulo, int status) =>
        Results.Problem(title: titulo, detail: TextoDoFechamento.De(resultado), statusCode: status);

    public static IResult MesInvalido() => Results.Problem(
        title: "Mês inválido",
        detail: "Informe o mês no formato AAAA-MM.",
        statusCode: StatusCodes.Status400BadRequest);

    public static IResult FormatoNaoSuportado() => Results.Problem(
        title: "Formato não suportado",
        detail: "Envie um extrato .ofx ou .csv do Inter.",
        statusCode: StatusCodes.Status415UnsupportedMediaType);

    public static IResult ArquivoAusente() => Results.Problem(
        title: "Arquivo ausente",
        detail: "Envie o extrato no campo 'arquivo'.",
        statusCode: StatusCodes.Status400BadRequest);

    public static IResult ArquivoGrandeDemais() => Results.Problem(
        title: "Arquivo grande demais",
        detail: "O extrato pode ter no máximo 2 MB.",
        statusCode: StatusCodes.Status413PayloadTooLarge);
}
