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
    NaoEncontrado,
}

/// <summary>Cria, muda e apaga objetivos, e soma o que a pessoa guardou.</summary>
public sealed class CuidarDosObjetivos(IRepositorioDeObjetivos objetivos)
{
    public const int Limite = 50;
    public const int TamanhoDoNome = 60;
    private const decimal MaiorValor = 1_000_000_000m;

    public Task<IReadOnlyList<Objetivo>> ListarAsync(CancellationToken cancelamento = default) => objetivos.ListarAsync(cancelamento);

    public async Task<ResultadoDoObjetivo> CriarAsync(Objetivo objetivo, CancellationToken cancelamento = default)
    {
        if (!Valido(objetivo) || (await objetivos.ListarAsync(cancelamento)).Count >= Limite)
        {
            return ResultadoDoObjetivo.Invalido;
        }

        await objetivos.AdicionarAsync(Limpo(objetivo), cancelamento);
        return ResultadoDoObjetivo.Feito;
    }

    public async Task<ResultadoDoObjetivo> MudarAsync(Objetivo objetivo, CancellationToken cancelamento = default) =>
        !Valido(objetivo) ? ResultadoDoObjetivo.Invalido
        : await objetivos.AtualizarAsync(Limpo(objetivo), cancelamento) ? ResultadoDoObjetivo.Feito
        : ResultadoDoObjetivo.NaoEncontrado;

    /// <summary>Valor negativo é dinheiro tirado do objetivo; ele nunca fica abaixo de zero.</summary>
    public async Task<ResultadoDoObjetivo> GuardarAsync(int id, decimal valor, CancellationToken cancelamento = default)
    {
        if ((await objetivos.ListarAsync(cancelamento)).FirstOrDefault(o => o.Id == id) is not { } atual)
        {
            return ResultadoDoObjetivo.NaoEncontrado;
        }

        return valor == 0 ? ResultadoDoObjetivo.Invalido : await MudarAsync(atual with { Guardado = atual.Guardado + valor }, cancelamento);
    }

    public async Task<ResultadoDoObjetivo> ApagarAsync(int id, CancellationToken cancelamento = default) =>
        await objetivos.RemoverAsync(id, cancelamento) ? ResultadoDoObjetivo.Feito : ResultadoDoObjetivo.NaoEncontrado;

    private static bool Valido(Objetivo o) =>
        o.Nome.Trim().Length is > 0 and <= TamanhoDoNome
        && o.Meta is > 0 and <= MaiorValor
        && o.Guardado is >= 0 and <= MaiorValor
        && o.PorMes is null or (> 0 and <= MaiorValor)
        && Enum.IsDefined(o.Tipo);

    private static Objetivo Limpo(Objetivo o) => o with { Nome = o.Nome.Trim() };
}
