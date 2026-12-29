namespace HdsFinance.Domain;

/// <summary>
/// Um destino possível do aporte. Na bolsa, o preço é o de uma cota, e sem ele não dá para comprar.
/// A renda fixa é um destino só, que recebe qualquer valor.
/// </summary>
public sealed record AtivoParaAporte(
    string Chave, string Nome, string? Codigo, ClasseDeInvestimento Classe, decimal Valor, decimal? Preco, bool PrecoDaCotacao)
{
    public const string RendaFixa = "RENDA_FIXA";

    public bool EhRendaFixa => Chave == RendaFixa;

    /// <summary>A bolsa pela cotação; sem ela, pelo preço do dia do arquivo da B3. A renda fixa vem sempre por último.</summary>
    public static IReadOnlyList<AtivoParaAporte> De(ValorDaCarteira carteira, IReadOnlyDictionary<string, decimal> cotacoes)
    {
        var bolsa = carteira.Ativos.Where(a => a.Classe == ClasseDeInvestimento.RendaVariavel).Select(a =>
        {
            decimal? cotacao = a.Codigo is not null && cotacoes.TryGetValue(a.Codigo, out var atual) ? atual : null;
            var doArquivo = a.Codigo is not null && a.Quantidade > 0 && a.Valor > 0 ? a.Valor / a.Quantidade : (decimal?)null;
            return new AtivoParaAporte(
                a.Codigo ?? a.Nome, a.Nome, a.Codigo, a.Classe,
                cotacao is { } preco ? Math.Round(preco * a.Quantidade, 2) : a.Valor,
                cotacao ?? (doArquivo is { } p ? Math.Round(p, 2) : null),
                cotacao is not null);
        });
        var soNoExtrato = carteira.SoNoExtrato.Where(p => p.Classe == ClasseDeInvestimento.RendaVariavel)
            .Select(p => new AtivoParaAporte(p.Nome, p.Nome, null, p.Classe, p.Aplicado, null, false));
        return
        [
            .. bolsa.Concat(soNoExtrato).DistinctBy(a => a.Chave),
            new AtivoParaAporte(RendaFixa, "Renda fixa", null, ClasseDeInvestimento.RendaFixa, carteira.RendaFixa, null, false),
        ];
    }
}

/// <summary>Quantidade é de cotas, e fica em zero na renda fixa. Porcentagens com uma casa.</summary>
public sealed record CompraPlanejada(
    AtivoParaAporte Ativo, decimal PercentualHoje, decimal Meta, decimal Quantidade, decimal Compra, decimal PercentualDepois, bool Travado);

/// <summary>
/// Reparte um aporte pelas metas que a pessoa definiu: recebe mais quem está mais longe da própria meta, e nada é vendido.
/// É só conta: nenhum ativo é escolhido nem recomendado aqui. Sobra negativa é quanto as compras travadas passaram do aporte.
/// </summary>
public sealed record DivisaoDoAporte(decimal Aporte, decimal TotalHoje, IReadOnlyList<CompraPlanejada> Compras, decimal Sobra)
{
    /// <summary>Uma cota só entra com o troco se faltar ao menos metade dela para a meta.</summary>
    private const decimal ParteDaCota = 0.5m;

    /// <summary>As metas são só da bolsa: a renda fixa fica com o que falta para 100%.</summary>
    public static decimal MetaDaRendaFixa(IReadOnlyList<AtivoParaAporte> ativos, IReadOnlyDictionary<string, decimal> metas) =>
        Math.Max(0m, 100m - ativos.Where(a => !a.EhRendaFixa).Sum(a => metas.GetValueOrDefault(a.Chave)));

    /// <summary>A porcentagem de cada ativo da bolsa hoje, para baixo: a renda fixa absorve o arredondamento.</summary>
    public static IReadOnlyDictionary<string, decimal> MetasDeHoje(IReadOnlyList<AtivoParaAporte> ativos)
    {
        var total = ativos.Sum(a => a.Valor);
        return ativos.Where(a => !a.EhRendaFixa).ToDictionary(a => a.Chave, a => total <= 0 ? 0m : Math.Floor(a.Valor / total * 1000m) / 10m);
    }

    /// <summary>Travados: cotas na bolsa e reais na renda fixa, do jeito que a pessoa escolheu.</summary>
    public static DivisaoDoAporte Dividir(
        IReadOnlyList<AtivoParaAporte> ativos, IReadOnlyDictionary<string, decimal> metas, decimal aporte, IReadOnlyDictionary<string, decimal>? travados = null)
    {
        travados ??= new Dictionary<string, decimal>();
        var metaDe = ativos.ToDictionary(a => a.Chave, a => a.EhRendaFixa ? MetaDaRendaFixa(ativos, metas) : metas.GetValueOrDefault(a.Chave));
        var compras = ativos.ToDictionary(a => a.Chave, a => travados.TryGetValue(a.Chave, out var fixo) ? fixo * (a.EhRendaFixa ? 1m : a.Preco ?? 0m) : 0m);
        var resto = aporte - compras.Values.Sum();

        // Os livres dividem o resto entre si, então travar um ativo não deixa dinheiro parado.
        var livres = ativos.Where(a => !travados.ContainsKey(a.Chave) && metaDe[a.Chave] > 0 && (a.EhRendaFixa || a.Preco > 0)).ToList();
        var somaDasMetas = livres.Sum(a => metaDe[a.Chave]);
        if (resto > 0 && somaDasMetas > 0)
        {
            var bolo = livres.Sum(a => a.Valor) + resto;
            var alvos = livres.ToDictionary(a => a.Chave, a => bolo * metaDe[a.Chave] / somaDasMetas);
            var faltas = livres.ToDictionary(a => a.Chave, a => Math.Max(0m, alvos[a.Chave] - a.Valor));
            var fator = resto / faltas.Values.Sum();
            foreach (var ativo in livres)
            {
                var compra = ParaBaixo(ativo, faltas[ativo.Chave] * fator);
                compras[ativo.Chave] = compra;
                resto -= compra;
            }

            // O troco das cotas inteiras vai, uma compra por vez, para quem está mais longe da meta.
            while (livres.Select(a => (Ativo: a, Falta: alvos[a.Chave] - a.Valor - compras[a.Chave]))
                .Where(x => x.Ativo.EhRendaFixa ? Math.Min(resto, x.Falta) >= 0.01m : x.Ativo.Preco <= resto && x.Falta >= x.Ativo.Preco * ParteDaCota)
                .OrderByDescending(x => x.Falta).FirstOrDefault() is { Ativo: { } proximo } escolhido)
            {
                var compra = proximo.EhRendaFixa ? ParaBaixo(proximo, Math.Min(resto, escolhido.Falta)) : proximo.Preco!.Value;
                compras[proximo.Chave] += compra;
                resto -= compra;
            }
        }

        var hoje = ativos.Sum(a => a.Valor);
        var depois = hoje + compras.Values.Sum();
        return new DivisaoDoAporte(
            aporte,
            hoje,
            ativos.Select(a => new CompraPlanejada(
                a, Percentual(a.Valor, hoje), metaDe[a.Chave], a.Preco is > 0 ? compras[a.Chave] / a.Preco.Value : 0m,
                compras[a.Chave], Percentual(a.Valor + compras[a.Chave], depois), travados.ContainsKey(a.Chave))).ToList(),
            resto);
    }

    private static decimal ParaBaixo(AtivoParaAporte ativo, decimal valor) =>
        ativo.EhRendaFixa ? Math.Floor(valor * 100m) / 100m : Math.Floor(valor / ativo.Preco!.Value) * ativo.Preco.Value;

    private static decimal Percentual(decimal parte, decimal total) => total <= 0 ? 0m : Math.Round(parte / total * 100m, 1);
}

/// <summary>De onde sai o valor sugerido: as entradas de um mês.</summary>
public sealed record BaseDoAporte(MesDeReferencia Mes, decimal Entradas)
{
    public const decimal PercentualPadrao = 30m;

    /// <summary>O mês mais recente; se ele mal começou (menos da metade do que entrou no anterior), vale o anterior.</summary>
    public static BaseDoAporte? De(IReadOnlyList<ResumoMensal> meses)
    {
        if (meses.Count == 0)
        {
            return null;
        }

        var ultimo = meses[^1];
        var escolhido = meses.Count > 1 && ultimo.Entradas < meses[^2].Entradas / 2 ? meses[^2] : ultimo;
        return new BaseDoAporte(escolhido.Mes, escolhido.Entradas);
    }

    public decimal Sugerido(decimal percentual) => Math.Round(Entradas * percentual / 100m, 2);
}
