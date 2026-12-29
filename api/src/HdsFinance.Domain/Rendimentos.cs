namespace HdsFinance.Domain;

/// <summary>Uma compra (quantidade positiva) ou venda (negativa) na bolsa.</summary>
public sealed record NegociacaoNaB3(DateOnly Data, string Codigo, decimal Quantidade, decimal Preco);

/// <summary>
/// Informados é o que a pessoa digitou, pela <see cref="AtivoNaB3.Chave"/>: o preço médio na bolsa e o total aplicado na renda fixa.
/// </summary>
public sealed record CustosDaCarteira(IReadOnlyList<NegociacaoNaB3> Negociacoes, IReadOnlyDictionary<string, decimal> Informados);

/// <summary>Quanto rendeu, antes do imposto. Desde só existe na renda fixa emitida pelo banco.</summary>
public sealed record RendimentoDoAtivo(decimal Aplicado, decimal Ganho, decimal Percentual, DateOnly? Desde, bool Informado)
{
    public decimal? PrecoMedio(AtivoNaB3 ativo) =>
        ativo.Classe == ClasseDeInvestimento.RendaVariavel && ativo.Quantidade > 0 ? Math.Round(Aplicado / ativo.Quantidade, 2) : null;
}

/// <summary>
/// O que cada ativo vale na posição menos o que custou. Quando os dados não fecham, o ativo fica sem rendimento:
/// é melhor não mostrar do que mostrar errado.
/// </summary>
public sealed record Rendimentos(IReadOnlyDictionary<string, RendimentoDoAtivo> PorAtivo)
{
    // A posição só muda quando a compra liquida, dois dias úteis depois.
    private const int DiasDeLiquidacao = 5;
    private const int DiasDeFeriado = 5;
    private static readonly string[] TiposDeTitulo = ["CDB", "RDB", "LCI", "LCA"];

    public static Rendimentos De(PosicaoNaB3 posicao, CustosDaCarteira custos, IEnumerable<TransacaoCategorizada> transacoes)
    {
        var doExtrato = AplicadoNoExtrato(posicao, transacoes);
        var porAtivo = new Dictionary<string, RendimentoDoAtivo>();
        foreach (var ativo in posicao.Ativos)
        {
            var informado = custos.Informados.TryGetValue(ativo.Chave, out var custo);
            var naBolsa = ativo.Classe == ClasseDeInvestimento.RendaVariavel;
            decimal? aplicado = informado ? (naBolsa ? custo * ativo.Quantidade : custo)
                : naBolsa ? CustoDasCompras(ativo, posicao.Data, custos.Negociacoes)
                : ativo.Aplicado ?? (doExtrato.TryGetValue(ativo.Chave, out var valor) ? valor : null);
            if (aplicado is > 0)
            {
                porAtivo[ativo.Chave] = Novo(aplicado.Value, ativo.Valor, naBolsa ? null : ativo.Emissao, informado);
            }
        }

        return new Rendimentos(porAtivo);
    }

    /// <summary>A soma dos ativos que têm rendimento; nulo quando nenhum tem.</summary>
    public RendimentoDoAtivo? Da(IReadOnlyCollection<string> chaves)
    {
        var conhecidos = chaves.Where(PorAtivo.ContainsKey).Select(c => PorAtivo[c]).ToList();
        var aplicado = conhecidos.Sum(r => r.Aplicado);
        return conhecidos.Count == 0 ? null : Novo(aplicado, aplicado + conhecidos.Sum(r => r.Ganho), null, false);
    }

    private static RendimentoDoAtivo Novo(decimal aplicado, decimal valor, DateOnly? desde, bool informado)
    {
        aplicado = Math.Round(aplicado, 2);
        var ganho = valor - aplicado;
        return new RendimentoDoAtivo(aplicado, ganho, aplicado == 0 ? 0 : Math.Round(ganho / aplicado * 100, 1), desde, informado);
    }

    /// <summary>Preço médio das compras vezes a quantidade. Nulo se a quantidade negociada não chega na da posição.</summary>
    private static decimal? CustoDasCompras(AtivoNaB3 ativo, DateOnly data, IReadOnlyList<NegociacaoNaB3> negociacoes)
    {
        // No mesmo dia, as compras vêm antes: o arquivo não traz a hora.
        var negocios = negociacoes.Where(n => n.Codigo == ativo.Codigo && n.Data <= data).OrderBy(n => n.Data).ThenByDescending(n => n.Quantidade).ToList();
        decimal quantidade = 0m, custo = 0m;
        decimal? encontrado = null;
        foreach (var dia in negocios.GroupBy(n => n.Data))
        {
            foreach (var n in dia)
            {
                if (n.Quantidade > 0)
                {
                    custo += n.Quantidade * n.Preco;
                }
                else if (-n.Quantidade > quantidade)
                {
                    return null;
                }
                else
                {
                    custo += custo / quantidade * n.Quantidade;
                }

                quantidade += n.Quantidade;
            }

            if (quantidade == ativo.Quantidade)
            {
                encontrado = custo;
            }
            else if (dia.Key < data.AddDays(-DiasDeLiquidacao))
            {
                encontrado = null;
            }
        }

        return encontrado;
    }

    /// <summary>Liga cada título do banco à aplicação do extrato pela data de emissão e pelo tipo.</summary>
    private static Dictionary<string, decimal> AplicadoNoExtrato(PosicaoNaB3 posicao, IEnumerable<TransacaoCategorizada> transacoes)
    {
        var aplicacoes = transacoes
            .Where(t => t.Valor < 0 && !t.NoCartao && t.Categoria == TransacaoCategorizada.CategoriaDeMovimentacaoInterna && !TextoNormalizado.ContemAlgum(t.Descricao, ["RESGATE"]))
            .Select(t => (t.Data, Tipo: TipoDe(t.Descricao), Valor: -t.Valor))
            .Where(a => a.Tipo is not null)
            .ToList();
        var grupos = posicao.Ativos
            .Where(a => a is { Classe: ClasseDeInvestimento.RendaFixa, Aplicado: null, Emissao: not null } && TipoDe(a.Nome) is not null)
            .GroupBy(a => (Tipo: TipoDe(a.Nome), Emissao: a.Emissao!.Value))
            .OrderBy(g => g.Key.Emissao)
            .ToList();

        var diasUsados = grupos.ToDictionary(g => g.Key, g => aplicacoes.Where(a => a.Tipo == g.Key.Tipo && DiaUtil(a.Data) == g.Key.Emissao).ToList());
        var resultado = new Dictionary<string, decimal>();
        foreach (var grupo in grupos)
        {
            var doDia = diasUsados[grupo.Key];
            if (doDia.Count == 0)
            {
                var livres = aplicacoes
                    .Where(a => a.Tipo == grupo.Key.Tipo && a.Data < grupo.Key.Emissao && a.Data >= grupo.Key.Emissao.AddDays(-DiasDeFeriado)
                        && !diasUsados.Any(d => d.Key.Tipo == a.Tipo && d.Value.Contains(a)))
                    .ToList();
                doDia = livres.Where(a => a.Data == livres.Max(l => l.Data)).ToList();
                diasUsados[grupo.Key] = doDia;
            }

            var titulos = grupo.OrderBy(t => t.Valor).ToList();
            var valores = titulos.Count == 1 ? [doDia.Sum(a => a.Valor)] : doDia.Select(a => a.Valor).Order().ToList();
            if (valores.Count != titulos.Count)
            {
                continue;
            }

            foreach (var (titulo, aplicado) in titulos.Zip(valores).Where(p => EhPossivel(p.Second, p.First.Valor, posicao.Data.DayNumber - grupo.Key.Emissao.DayNumber)))
            {
                resultado[titulo.Chave] = aplicado;
            }
        }

        return resultado;
    }

    /// <summary>Fora disso, houve resgate parcial ou a aplicação não é a deste título.</summary>
    private static bool EhPossivel(decimal aplicado, decimal valor, int dias) =>
        aplicado > 0 && valor >= aplicado * 0.999m && valor <= aplicado * (1.005m + (0.001m * Math.Max(dias, 0)));

    private static string? TipoDe(string texto) => TiposDeTitulo.FirstOrDefault(t => TextoNormalizado.ContemAlgum(texto, [t]));

    private static DateOnly DiaUtil(DateOnly data) => data.DayOfWeek switch
    {
        DayOfWeek.Saturday => data.AddDays(2),
        DayOfWeek.Sunday => data.AddDays(1),
        _ => data,
    };
}
