using System.Buffers.Text;
using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

/// <summary>Porta: os objetivos da conta.</summary>
public interface IRepositorioDeObjetivos
{
    Task<IReadOnlyList<Objetivo>> ListarAsync(CancellationToken cancelamento = default);

    Task AdicionarAsync(Objetivo objetivo, CancellationToken cancelamento = default);

    /// <summary>Falso quando o objetivo não existe nesta conta.</summary>
    Task<bool> AtualizarAsync(Objetivo objetivo, CancellationToken cancelamento = default);

    Task<bool> RemoverAsync(int id, CancellationToken cancelamento = default);
}

public enum ResultadoDoObjetivo
{
    Feito,
    Invalido,
    TituloEmUso,
    PassaDaRendaFixa,
    NaoEncontrado,
}

/// <summary>Um papel de renda fixa que dá para vincular, e o objetivo que já o usa.</summary>
public sealed record TituloParaVincular(string Titulo, string Nome, DateOnly? Vencimento, decimal Valor, int? ObjetivoId);

/// <summary>O que a tela oferece ao editar. RendaFixaPorMes é nula sem posição da B3 ou sem extrato.</summary>
public sealed record VinculosDosObjetivos(IReadOnlyList<TituloParaVincular> Titulos, decimal? RendaFixaPorMes);

/// <summary>Cria, muda e apaga objetivos, soma o que a pessoa guardou e mantém em dia o que está vinculado à renda fixa.</summary>
public sealed class CuidarDosObjetivos(IRepositorioDeObjetivos objetivos, IRepositorioDePosicao? posicoes = null, PlanejarAporte? aporte = null)
{
    public const int Limite = 50;
    public const int TamanhoDoNome = 60;
    public const int LimiteDeLinks = 30;
    public const int TamanhoDoEndereco = 2000;
    public const int TamanhoDaFoto = 100_000;
    private const string InicioDaFoto = "data:image/jpeg;base64,";
    private const int LimiteDeTitulos = 100;
    private const decimal MaiorValor = 1_000_000_000m;

    public async Task<IReadOnlyList<Objetivo>> ListarAsync(CancellationToken cancelamento = default)
    {
        var salvos = await objetivos.ListarAsync(cancelamento);
        var posicao = posicoes is not null && salvos.Any(o => o.Titulos.Count > 0) ? await posicoes.ObterAsync(cancelamento) : null;
        var porMes = aporte is not null && salvos.Any(o => o.PercentualDaRendaFixa is not null) ? await aporte.RendaFixaPorMesAsync(cancelamento) : null;
        return salvos.Select(o => o.Atualizado(posicao, porMes)).ToList();
    }

    public async Task<VinculosDosObjetivos> VinculosAsync(CancellationToken cancelamento = default)
    {
        var salvos = await objetivos.ListarAsync(cancelamento);
        var posicao = posicoes is null ? null : await posicoes.ObterAsync(cancelamento);
        return new VinculosDosObjetivos(
            (posicao?.Ativos ?? []).Where(a => a.Titulo is not null)
                .Select(a => new TituloParaVincular(a.Titulo!, a.Nome, a.Vencimento, a.Valor, salvos.FirstOrDefault(o => o.Titulos.Contains(a.Titulo!))?.Id))
                .ToList(),
            aporte is null ? null : await aporte.RendaFixaPorMesAsync(cancelamento));
    }

    public async Task<ResultadoDoObjetivo> CriarAsync(Objetivo objetivo, CancellationToken cancelamento = default)
    {
        var salvos = await objetivos.ListarAsync(cancelamento);
        if (!Valido(objetivo) || salvos.Count >= Limite)
        {
            return ResultadoDoObjetivo.Invalido;
        }

        if (Conflito(objetivo, salvos) is { } conflito)
        {
            return conflito;
        }

        await objetivos.AdicionarAsync(Limpo(objetivo), cancelamento);
        return ResultadoDoObjetivo.Feito;
    }

    public async Task<ResultadoDoObjetivo> MudarAsync(Objetivo objetivo, CancellationToken cancelamento = default) =>
        !Valido(objetivo) ? ResultadoDoObjetivo.Invalido
        : Conflito(objetivo, (await objetivos.ListarAsync(cancelamento)).Where(o => o.Id != objetivo.Id)) is { } conflito ? conflito
        : await objetivos.AtualizarAsync(Limpo(objetivo), cancelamento) ? ResultadoDoObjetivo.Feito
        : ResultadoDoObjetivo.NaoEncontrado;

    /// <summary>Valor negativo é dinheiro tirado do objetivo; ele nunca fica abaixo de zero. O vinculado só muda pela posição.</summary>
    public async Task<ResultadoDoObjetivo> GuardarAsync(int id, decimal valor, CancellationToken cancelamento = default)
    {
        if ((await objetivos.ListarAsync(cancelamento)).FirstOrDefault(o => o.Id == id) is not { } atual)
        {
            return ResultadoDoObjetivo.NaoEncontrado;
        }

        return valor == 0 || atual.Titulos.Count > 0 ? ResultadoDoObjetivo.Invalido : await MudarAsync(atual with { Guardado = atual.Guardado + valor }, cancelamento);
    }

    public async Task<ResultadoDoObjetivo> ApagarAsync(int id, CancellationToken cancelamento = default) =>
        await objetivos.RemoverAsync(id, cancelamento) ? ResultadoDoObjetivo.Feito : ResultadoDoObjetivo.NaoEncontrado;

    /// <summary>O mesmo dinheiro não conta em dois objetivos, nem no guardado nem no plano do mês.</summary>
    private static ResultadoDoObjetivo? Conflito(Objetivo novo, IEnumerable<Objetivo> outros)
    {
        var lista = outros.ToList();
        return lista.Any(o => o.Titulos.Intersect(novo.Titulos).Any()) ? ResultadoDoObjetivo.TituloEmUso
            : novo.PercentualDaRendaFixa is { } parte && parte + lista.Where(o => !o.Realizado).Sum(o => o.PercentualDaRendaFixa ?? 0) > 100 ? ResultadoDoObjetivo.PassaDaRendaFixa
            : null;
    }

    private static bool Valido(Objetivo o) =>
        o.Nome.Trim().Length is > 0 and <= TamanhoDoNome
        && o.Meta is > 0 and <= MaiorValor
        && o.Guardado is >= 0 and <= MaiorValor
        && o.PorMes is null or (> 0 and <= MaiorValor)
        && o.PercentualDaRendaFixa is null or (>= 1 and <= 100)
        && o.Titulos.Count <= LimiteDeTitulos && o.Titulos.All(t => t.Length is > 0 and <= TamanhoDoNome)
        && o.Links.Count <= LimiteDeLinks && o.Links.All(LinkValido)
        && Enum.IsDefined(o.Tipo);

    /// <summary>Só http e https: outro esquema viraria código ao clicar.</summary>
    private static bool LinkValido(LinkDoObjetivo link) =>
        (link.Nome?.Trim().Length ?? 0) <= TamanhoDoNome && EnderecoDe(link.Endereco) is not null && FotoValida(link.Foto);

    /// <summary>A foto que a pessoa escolheu, já reduzida pelo navegador, em data URL.</summary>
    private static bool FotoValida(string? foto) =>
        foto is null || (foto.Length <= TamanhoDaFoto && foto.StartsWith(InicioDaFoto, StringComparison.Ordinal) && Base64.IsValid(foto.AsSpan(InicioDaFoto.Length)));

    /// <summary>Nulo quando o endereço não serve para um link.</summary>
    public static Uri? EnderecoDe(string? texto) =>
        texto is { Length: <= TamanhoDoEndereco } && Uri.TryCreate(texto.Trim(), UriKind.Absolute, out var endereco)
        && (endereco.Scheme == Uri.UriSchemeHttps || endereco.Scheme == Uri.UriSchemeHttp) ? endereco : null;

    private static Objetivo Limpo(Objetivo o) => o with
    {
        Nome = o.Nome.Trim(),
        Titulos = o.Titulos.Distinct().ToList(),
        Links = o.Links.Select(l => new LinkDoObjetivo(l.Endereco.Trim(), string.IsNullOrWhiteSpace(l.Nome) ? null : l.Nome.Trim(), l.Foto)).ToList(),
    };
}
