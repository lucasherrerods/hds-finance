namespace HdsFinance.Domain;

public sealed record RegraDeCategoria(string Categoria, IReadOnlyList<string> Palavras);

public sealed record GastoPorCategoria(string Categoria, decimal Valor)
{
    /// <summary>Do maior para o menor, com os estornos abatidos.</summary>
    public static IReadOnlyList<GastoPorCategoria> Somar(IEnumerable<Transacao> gastos, Categorizador categorizador) => gastos
        .GroupBy(categorizador.Categorizar)
        .Select(g => new GastoPorCategoria(g.Key, -g.Sum(t => t.Valor)))
        .Where(g => g.Valor > 0)
        .OrderByDescending(g => g.Valor)
        .ToList();
}

/// <summary>Uma correção feita pela pessoa: aquela descrição, e o mesmo lugar escrito de outro jeito, vai sempre para aquela categoria.</summary>
public sealed record CategoriaAprendida(string Descricao, string Categoria);

/// <summary>
/// A primeira regra com alguma palavra presente na descrição define a categoria.
/// As palavras são comparadas inteiras, sem acento e sem diferenciar maiúsculas.
/// </summary>
public sealed class Categorizador
{
    public const string SemCategoria = "Sem categoria";

    /// <summary>
    /// Regras para os nomes que mais aparecem no extrato. Cada regra dá uma categoria fina, e cada categoria
    /// pertence a um grupo (<see cref="GruposDeCategoria"/>). A ordem importa: "amazon prime" precisa vir antes
    /// de "amazon", e "mercado livre" antes de "mercado".
    /// </summary>
    public static Categorizador Padrao { get; } = new(
    [
        new RegraDeCategoria("Streaming de vídeo",
            ["netflix", "youtube", "disney", "prime video", "amazon prime", "hbo", "globoplay", "paramount", "crunchyroll", "telecine", "mubi"]),
        new RegraDeCategoria("Streaming de música", ["spotify", "deezer", "tidal"]),
        new RegraDeCategoria("Serviços digitais",
        [
            "icloud", "apple com", "chatgpt", "openai", "google one", "claude ai", "anthropic", "canva", "dropbox",
            "github", "microsoft", "adobe", "notion", "duolingo", "tinder",
        ]),
        new RegraDeCategoria("Compras online",
        [
            "amazon", "mercado livre", "mercadolivre", "shopee", "magalu", "magazine luiza", "americanas",
            "aliexpress", "shein", "temu", "enjoei", "olx",
        ]),
        new RegraDeCategoria("Delivery de alimentos", ["ifood", "ifd", "rappi", "ze delivery", "zedelivery"]),
        new RegraDeCategoria("Supermercado",
        [
            "mercado", "supermercado", "supermercados", "hipermercado", "minimercado", "mercadinho", "mercearia", "atacadao",
            "atacadista", "assai", "carrefour", "pao de acucar", "sams club", "oxxo", "zaffari", "tenda atacado",
        ]),
        new RegraDeCategoria("Restaurantes, bares e lanchonetes",

            [
                "restaurante", "lanchonete", "pizzaria", "pizza", "hamburgueria", "burger", "burguer", "cafeteria", "churrascaria",
                "bar", "boteco", "sushi", "temakeria", "pastelaria", "mcdonalds", "mc donalds", "habibs", "outback", "subway",
                "starbucks", "madero", "kfc", "spoleto", "giraffas",
            ]),
        new RegraDeCategoria("Alimentos e bebidas", ["padaria", "panificadora", "confeitaria", "hortifruti", "acougue", "emporio", "adega"]),
        new RegraDeCategoria("Lanches e guloseimas",
            ["sorveteria", "sorvetes", "doceria", "chocolates", "cacau show", "kopenhagen", "acai"]),
        new RegraDeCategoria("Táxi e transporte privado urbano", ["uber", "99 corrida", "99 ride", "99 tecnologia", "99app", "99pop", "99 taxi", "cabify", "taxi", "indrive"]),
        new RegraDeCategoria("Combustível", ["posto", "auto posto", "combustivel", "combustiveis", "abastece ai", "ipiranga", "shell", "petrobras"]),
        new RegraDeCategoria("Pedágios e pagamentos no veículo",
            ["estacionamento", "pedagio", "sem parar", "veloe", "conectcar", "estapar", "zona azul", "taggy"]),
        new RegraDeCategoria("Transporte público", ["metro", "onibus", "bilhete unico", "cptm", "sptrans", "riocard"]),
        new RegraDeCategoria("Aluguel e condomínio", ["aluguel", "condominio"]),
        new RegraDeCategoria("Contas da casa",
            ["energia", "luz", "enel", "cemig", "copel", "light", "agua", "sabesp", "gas", "comgas", "neoenergia", "equatorial", "energisa",
                "cpfl", "edp", "celesc", "coelba", "sanepar", "copasa", "cedae", "embasa", "ultragaz", "liquigas"]),
        new RegraDeCategoria("Internet e telefone", ["internet", "vivo", "claro", "tim", "telefonica"]),
        new RegraDeCategoria("Farmácia", ["farmacia", "farmacias", "drogaria", "drogarias", "drogasil", "raia", "pague menos", "panvel", "drogao"]),
        new RegraDeCategoria("Academia", ["academia", "smart fit", "smartfit", "gympass", "wellhub", "totalpass", "bluefit", "crossfit"]),
        new RegraDeCategoria("Consultas e planos de saúde",
            ["hospital", "clinica", "laboratorio", "dentista", "odonto", "unimed", "amil", "hapvida", "psicologo", "psicologa", "fisioterapia"]),
        new RegraDeCategoria("Bem-estar", ["barbearia", "salao de beleza", "cabeleireiro", "manicure", "estetica", "perfumaria", "boticario", "sephora"]),
        new RegraDeCategoria("Cinema e eventos", ["cinema", "ingresso", "sympla", "teatro", "cinemark", "cinepolis", "eventim", "ticketmaster"]),
        new RegraDeCategoria("Jogos", ["steam", "playstation", "xbox", "nintendo", "steampowered", "epic games", "riot games"]),
        new RegraDeCategoria("Viagens",
        [
            "latam", "gol linhas", "azul linhas", "booking", "airbnb", "decolar", "123milhas", "hotel", "pousada", "hostel",
            "rodoviaria", "buser", "clickbus", "localiza", "movida",
        ]),
        new RegraDeCategoria("Apostas", ["kaizen gaming", "betano", "bet365", "sportingbet", "blaze", "pixbet", "estrela bet", "bet"]),
        new RegraDeCategoria("Cursos", ["escola", "faculdade", "curso", "udemy", "alura", "hotmart"]),
        new RegraDeCategoria("Livros", ["livraria", "kindle", "estante virtual"]),
        new RegraDeCategoria("Pet shop e veterinário", ["petz", "cobasi", "petshop", "pet shop", "veterinario", "veterinaria", "petlove"]),
        new RegraDeCategoria("Tarifas bancárias", ["tarifa", "anuidade"]),
        new RegraDeCategoria("Juros e IOF", ["iof", "juros"]),
        new RegraDeCategoria("Impostos", ["imposto", "iptu", "ipva", "darf"]),
        new RegraDeCategoria("Vestuário",
            ["renner", "riachuelo", "lojas marisa", "cia hering", "centauro", "netshoes", "decathlon", "calcados", "modas"]),
        new RegraDeCategoria("Compras", ["leroy merlin", "kalunga", "casas bahia", "havan", "daiso", "papelaria", "ferragens", "material de construcao"]),
        new RegraDeCategoria("Lojas", ["loja", "lojas"]),
    ]);

    private readonly (string Categoria, string[] Palavras)[] _regras;
    private readonly IReadOnlyDictionary<string, string> _aprendidas = new Dictionary<string, string>();
    private readonly IReadOnlyDictionary<string, string> _porLugar = new Dictionary<string, string>();

    public Categorizador(IEnumerable<RegraDeCategoria> regras)
    {
        _regras = regras
            .Select(r => (r.Categoria, r.Palavras.Select(TextoNormalizado.ParaComparar).Where(p => p.Length > 0).ToArray()))
            .ToArray();
    }

    private Categorizador(Categorizador original, IReadOnlyDictionary<string, string> aprendidas)
    {
        _regras = original._regras;
        _aprendidas = aprendidas;
        // O mesmo lugar com duas categorias não ensina nada sobre a terceira descrição.
        _porLugar = aprendidas
            .GroupBy(a => NomeDoLugar.De(a.Key), a => a.Value)
            .Where(g => g.Distinct().Count() == 1)
            .ToDictionary(g => g.Key, g => g.First());
    }

    /// <summary>
    /// As categorias que as regras conhecem, na ordem delas, depois as dos grupos que não têm regra
    /// (dá para escolher mesmo sem reconhecimento automático), e "Sem categoria" no fim.
    /// </summary>
    public IReadOnlyList<string> Categorias =>
    [
        .. _regras.Select(r => r.Categoria)
            .Append(Emprestimo.Categoria)
            .Concat(GruposDeCategoria.Todos.SelectMany(g => g.Categorias))
            .Where(c => c != SemCategoria)
            .Distinct(),
        SemCategoria,
    ];

    /// <summary>A forma da descrição usada para lembrar uma correção: sem acento, caixa nem pontuação.</summary>
    public static string ChaveDaDescricao(string descricao) => TextoNormalizado.ParaComparar(descricao);

    /// <summary>As mesmas regras, com as correções da pessoa na frente. Correções novas substituem as antigas.</summary>
    public Categorizador ComAprendidas(IEnumerable<CategoriaAprendida> aprendidas)
    {
        var juntas = new Dictionary<string, string>(_aprendidas);
        foreach (var aprendida in aprendidas)
        {
            juntas[ChaveDaDescricao(aprendida.Descricao)] = aprendida.Categoria;
        }

        return new Categorizador(this, juntas);
    }

    public string Categorizar(Transacao transacao) =>
        transacao.Categoria is { } escolhida && escolhida != TransacaoCategorizada.CategoriaDeEntrada ? escolhida
        : _aprendidas.TryGetValue(ChaveDaDescricao(transacao.Descricao), out var aprendida)
            || _porLugar.TryGetValue(NomeDoLugar.De(transacao.Descricao), out aprendida)
            ? aprendida
            : Emprestimo.NaDescricao(transacao.Descricao) ? Emprestimo.Categoria
            : _regras.FirstOrDefault(r => TextoNormalizado.ContemAlgum(transacao.Descricao, r.Palavras)).Categoria ?? SemCategoria;
}
