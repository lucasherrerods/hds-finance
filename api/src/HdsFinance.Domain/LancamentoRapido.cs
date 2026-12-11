using System.Globalization;

namespace HdsFinance.Domain;

/// <summary>
/// Compra avisada pelo atalho do iPhone na hora do pagamento. Fica provisória até o extrato ou a fatura
/// trazer a mesma compra: aí a versão do banco vence, porque data, nome e valor oficiais são os dela.
/// </summary>
public static class LancamentoRapido
{
    public const string PrefixoDaChave = "atalho:";

    private const int DiasAntes = 2;
    private const int DiasDepois = 5;

    /// <summary>Entra como compra no cartão: é gasto, mas não mexe no saldo até o banco confirmar.</summary>
    public static Transacao Criar(DateOnly data, decimal valor, string estabelecimento, string? cartao, string id) =>
        new(data, -Math.Abs(valor), estabelecimento.Trim(), TipoDeTransacao.CompraNoCartao, PrefixoDaChave + id)
        {
            Banco = TextoNormalizado.ParaComparar(cartao ?? string.Empty).Split(' ').Any(p => p is "NU" or "NUBANK") ? Banco.Nubank : Banco.Inter,
        };

    /// <summary>Aceita "R$ 1.234,56", "1234.56" ou "1,234.56". Nulo para o que não é valor ou é zero.</summary>
    public static decimal? LerValor(string texto)
    {
        var limpo = new string(texto.Where(c => char.IsDigit(c) || c is ',' or '.').ToArray());
        var decimalEm = limpo.LastIndexOfAny([',', '.']);
        if (decimalEm >= 0 && limpo.Length - decimalEm - 1 is 1 or 2)
        {
            limpo = limpo[..decimalEm].Replace(",", string.Empty).Replace(".", string.Empty) + "." + limpo[(decimalEm + 1)..];
        }
        else
        {
            limpo = limpo.Replace(",", string.Empty).Replace(".", string.Empty);
        }

        return decimal.TryParse(limpo, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var valor) && valor > 0 ? valor : null;
    }

    /// <summary>
    /// Tira cada provisório que o banco já trouxe: mesmo valor e data próxima, preferindo nome parecido.
    /// A categoria escolhida no provisório passa para a compra do banco, se ela não tiver uma.
    /// </summary>
    public static IReadOnlyList<Transacao> Conciliar(IEnumerable<Transacao> transacoes)
    {
        var todas = transacoes.ToList();
        var usadas = new HashSet<int>();
        var confirmados = new HashSet<int>();
        var categorias = new Dictionary<int, string>();
        // Os pares de nome parecido escolhem primeiro, para um provisório não roubar a compra de outro.
        var pares =
            from p in Enumerable.Range(0, todas.Count)
            where todas[p].Provisoria
            from i in Enumerable.Range(0, todas.Count)
            where !todas[i].Provisoria
                && todas[i].Tipo is TipoDeTransacao.Comum or TipoDeTransacao.CompraNoCartao
                && todas[i].Valor == todas[p].Valor
                && DataProxima(todas[p].Data, todas[i].Data)
            orderby NomeParecido(todas[p].Descricao, todas[i].Descricao) descending,
                Math.Abs(todas[i].Data.DayNumber - todas[p].Data.DayNumber), todas[p].Data
            select (Provisorio: p, DoBanco: i);
        foreach (var (p, indice) in pares.ToList())
        {
            if (confirmados.Contains(p) || !usadas.Add(indice))
            {
                continue;
            }

            confirmados.Add(p);
            if (todas[p].Categoria is { } categoria && todas[indice].Categoria is null)
            {
                categorias[indice] = categoria;
            }
        }

        return todas
            .Select((t, i) => categorias.TryGetValue(i, out var categoria) ? t with { Categoria = categoria } : t)
            .Where((_, i) => !confirmados.Contains(i))
            .ToList();
    }

    /// <summary>O print também é provisório, mas não foi avisado na hora.</summary>
    internal static bool VeioDoAtalho(Transacao t) => t.Provisoria && !FaturaAberta.VeioDoPrint(t);

    internal static bool DataProxima(DateOnly doAviso, DateOnly doBanco) =>
        doBanco >= doAviso.AddDays(-DiasAntes) && doBanco <= doAviso.AddDays(DiasDepois);

    /// <summary>"Padaria Pao Quente" e "PAG*PAOQUENTE": basta uma palavra do aviso aparecer no texto do banco.</summary>
    internal static bool NomeParecido(string doAtalho, string doBanco)
    {
        var banco = TextoNormalizado.ParaComparar(doBanco).Replace(" ", string.Empty);
        return TextoNormalizado.ParaComparar(doAtalho).Split(' ').Any(p => p.Length >= 4 && banco.Contains(p, StringComparison.Ordinal));
    }
}
