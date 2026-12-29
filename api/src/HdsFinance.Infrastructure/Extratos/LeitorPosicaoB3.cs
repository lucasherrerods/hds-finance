using System.Globalization;
using System.Text.RegularExpressions;
using System.Xml;
using HdsFinance.Application.Admin;
using HdsFinance.Domain;

namespace HdsFinance.Infrastructure.Extratos;

/// <summary>
/// Lê o Excel de posição da Área do Investidor: uma aba por tipo de investimento, com as colunas achadas pelo nome.
/// O Excel de negociação, com as compras e vendas, também é aceito. Instituição, conta e CNPJ não são lidos.
/// </summary>
public sealed partial class LeitorPosicaoB3 : ILeitorDePosicao
{
    private const string NaoEhPosicao = "O arquivo não parece a posição da Área do Investidor da B3.";
    private const string Produto = "PRODUTO";
    private static readonly string[] AbasDeRendaFixa = ["RENDA FIXA", "TESOURO"];
    private static readonly string[] AbasDeRendaVariavel = ["ACOES", "BDR", "ETF", "FUNDO", "FUNDOS"];

    // Na ordem de preferência: na renda fixa, o valor na curva é o que a corretora costuma mostrar.
    private static readonly string[] ColunasDeValor = ["VALOR ATUALIZADO CURVA", "VALOR ATUALIZADO MTM", "VALOR ATUALIZADO FECHAMENTO", "VALOR ATUALIZADO", "VALOR LIQUIDO", "VALOR BRUTO"];

    public ResultadoDaLeituraDePosicao Ler(byte[] conteudo, string nomeDoArquivo)
    {
        IReadOnlyList<Aba> abas;
        try
        {
            abas = PlanilhaXlsx.Ler(conteudo);
        }
        catch (Exception erro) when (erro is InvalidDataException or XmlException or ArgumentException or NotSupportedException)
        {
            return new ResultadoDaLeituraDePosicao.Invalida("Não foi possível ler a planilha.");
        }

        if (LerNegociacoes(abas) is { } negociacoes)
        {
            return negociacoes;
        }

        var ativos = new List<AtivoNaB3>();
        var naoLidas = new List<string>();
        var semValor = 0;
        var reconhecidas = 0;
        foreach (var aba in abas)
        {
            var cabecalho = aba.Linhas.Select((l, i) => (Colunas: Colunas(l), Indice: i)).FirstOrDefault(l => l.Colunas.ContainsKey(Produto));
            if (cabecalho.Colunas is not { } colunas)
            {
                continue;
            }

            var valores = ColunasDeValor.Where(colunas.ContainsKey).Select(c => colunas[c]).ToList();
            var linhas = aba.Linhas.Skip(cabecalho.Indice + 1).Where(l => l.ContainsKey(colunas[Produto])).ToList();
            if (ClasseDa(aba.Nome) is not { } classe || valores.Count == 0)
            {
                if (linhas.Count > 0)
                {
                    naoLidas.Add(aba.Nome);
                }

                continue;
            }

            reconhecidas++;
            foreach (var linha in linhas)
            {
                if (valores.Select(v => Numero(linha.GetValueOrDefault(v))).FirstOrDefault(v => v is not null) is not { } valor)
                {
                    semValor++;
                    continue;
                }

                var codigo = Campo("CODIGO DE NEGOCIACAO")?.Texto;
                ativos.Add(new AtivoNaB3(
                    LeitorFaturaInterPdf.TextoLimpo(NomeDo(linha[colunas[Produto]].Texto, codigo)), codigo, classe,
                    Numero(Campo("QUANTIDADE")) ?? 0m, Math.Round(valor, 2),
                    classe == ClasseDeInvestimento.RendaFixa ? TituloDe(Campo("CODIGO") ?? Campo("CODIGO ISIN")) : null, Data(Campo("VENCIMENTO")))
                {
                    Emissao = classe == ClasseDeInvestimento.RendaFixa ? Data(Campo("DATA DE EMISSAO")) : null,
                    Aplicado = classe == ClasseDeInvestimento.RendaFixa ? Numero(Campo("VALOR APLICADO")) : null,
                });

                Celula? Campo(string nome) => colunas.TryGetValue(nome, out var c) ? linha.GetValueOrDefault(c) : null;
            }
        }

        if (reconhecidas == 0)
        {
            return new ResultadoDaLeituraDePosicao.Invalida(NaoEhPosicao);
        }

        // O mesmo ativo em duas corretoras vem em duas linhas. Dois CDBs do mesmo banco têm o mesmo nome, mas títulos diferentes.
        var juntos = ativos.GroupBy(a => (Chave: a.Chave, a.Classe))
            .Select(g => g.First() with { Quantidade = g.Sum(a => a.Quantidade), Valor = g.Sum(a => a.Valor), Aplicado = g.All(a => a.Aplicado is not null) ? g.Sum(a => a.Aplicado) : null })
            .ToList();
        return new ResultadoDaLeituraDePosicao.Lida(DataDoNome(nomeDoArquivo), juntos, semValor, naoLidas);
    }

    private static ResultadoDaLeituraDePosicao? LerNegociacoes(IReadOnlyList<Aba> abas)
    {
        string[] nomes = ["DATA DO NEGOCIO", "TIPO DE MOVIMENTACAO", "CODIGO DE NEGOCIACAO", "QUANTIDADE", "PRECO"];
        foreach (var aba in abas)
        {
            var cabecalho = aba.Linhas.Select((l, i) => (Colunas: Colunas(l), Indice: i)).FirstOrDefault(l => nomes.All(l.Colunas.ContainsKey));
            if (cabecalho.Colunas is not { } colunas)
            {
                continue;
            }

            var lista = new List<NegociacaoNaB3>();
            foreach (var (linha, i) in aba.Linhas.Select((l, i) => (l, i)).Skip(cabecalho.Indice + 1).Where(l => l.l.ContainsKey(colunas["CODIGO DE NEGOCIACAO"])))
            {
                var celulas = nomes.Select(n => linha.GetValueOrDefault(colunas[n])).ToList();
                decimal? sinal = TextoNormalizado.ParaComparar(celulas[1]?.Texto ?? string.Empty) switch { "COMPRA" => 1m, "VENDA" => -1m, _ => null };
                if (Data(celulas[0]) is not { } data || sinal is null || Numero(celulas[3]) is not { } quantidade || Numero(celulas[4]) is not { } preco || quantidade <= 0 || preco < 0)
                {
                    return new ResultadoDaLeituraDePosicao.Invalida($"Não foi possível ler a linha {i + 1} das negociações.");
                }

                // O mercado fracionário acrescenta um F ao código do mesmo papel.
                lista.Add(new NegociacaoNaB3(data, Fracionario().Replace(celulas[2]!.Texto.Trim().ToUpperInvariant(), "$1"), sinal.Value * quantidade, preco));
            }

            return new ResultadoDaLeituraDePosicao.Negociacoes(lista);
        }

        return null;
    }

    private static Dictionary<string, int> Colunas(IReadOnlyDictionary<int, Celula> linha)
    {
        var colunas = new Dictionary<string, int>();
        foreach (var (coluna, celula) in linha.OrderBy(c => c.Key))
        {
            colunas.TryAdd(TextoNormalizado.ParaComparar(celula.Texto), coluna);
        }

        return colunas;
    }

    private static ClasseDeInvestimento? ClasseDa(string aba) =>
        TextoNormalizado.ContemAlgum(aba, AbasDeRendaFixa) ? ClasseDeInvestimento.RendaFixa
        : TextoNormalizado.ContemAlgum(aba, AbasDeRendaVariavel) ? ClasseDeInvestimento.RendaVariavel
        : null;

    /// <summary>"ABCD3 - EMPRESA EXEMPLO S.A." repete o código, que já tem o próprio campo.</summary>
    private static string NomeDo(string produto, string? codigo) =>
        codigo is not null && produto.StartsWith(codigo + " - ", StringComparison.OrdinalIgnoreCase) ? produto[(codigo.Length + 3)..] : produto;

    private static string? TituloDe(Celula? celula) =>
        celula is null || LeitorFaturaInterPdf.TextoLimpo(celula.Texto) is not { Length: > 1 and <= 60 } titulo ? null : titulo;

    private static DateOnly? Data(Celula? celula) =>
        DateOnly.TryParseExact(celula?.Texto.Trim(), "dd/MM/yyyy", CultureInfo.InvariantCulture, DateTimeStyles.None, out var data) ? data : null;

    /// <summary>Célula de número usa ponto decimal; a de texto vem como no papel ("R$ 1.234,56"), e "-" é vazio.</summary>
    private static decimal? Numero(Celula? celula)
    {
        if (celula is null)
        {
            return null;
        }

        var (texto, estilo, cultura) = celula.Numero
            ? (celula.Texto, NumberStyles.Float, CultureInfo.InvariantCulture)
            : (celula.Texto.Replace("R$", string.Empty).Trim(), NumberStyles.Number, CultureInfo.GetCultureInfo("pt-BR"));
        return decimal.TryParse(texto, estilo, cultura, out var numero) ? numero : null;
    }

    private static DateOnly? DataDoNome(string nome) =>
        DataNoNome().Match(nome) is { Success: true } m
        && DateOnly.TryParseExact(m.Value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var data) ? data : null;

    [GeneratedRegex(@"^([A-Z0-9]{4}\d{1,2})F$")]
    private static partial Regex Fracionario();

    [GeneratedRegex(@"20\d{2}-\d{2}-\d{2}")]
    private static partial Regex DataNoNome();
}
