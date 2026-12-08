using HdsFinance.Domain;

namespace HdsFinance.Application.Admin;

/// <summary>Porta: o que o admin decidiu sobre os recorrentes, pela descrição.</summary>
public interface IRepositorioDeRecorrentes
{
    Task<IReadOnlyList<RecorrenteDefinida>> ListarAsync(CancellationToken cancelamento = default);

    /// <summary>Cria ou troca a decisão sobre a descrição.</summary>
    Task DefinirAsync(RecorrenteDefinida definida, CancellationToken cancelamento = default);

    /// <summary>Esquece a decisão: o que era sugestão volta a ser sugestão, e o adicionado some.</summary>
    Task<bool> RemoverAsync(string chave, CancellationToken cancelamento = default);
}

public enum ResultadoDoRecorrente
{
    Definido,
    Invalido,
    NaoEncontrado,
}

/// <summary>Confirma, corrige, adiciona ou ignora um recorrente. Valor e dia, quando vêm, precisam fazer sentido.</summary>
public sealed class DefinirRecorrente(IRepositorioDeRecorrentes recorrentes)
{
    private const int TamanhoMaximo = 200;

    public async Task<ResultadoDoRecorrente> ExecutarAsync(RecorrenteDefinida definida, CancellationToken cancelamento = default)
    {
        var descricao = definida.Descricao?.Trim() ?? string.Empty;
        if (descricao.Length == 0 || descricao.Length > TamanhoMaximo || definida.Valor is <= 0 || definida.Dia is < 1 or > 31)
        {
            return ResultadoDoRecorrente.Invalido;
        }

        await recorrentes.DefinirAsync(definida with { Descricao = descricao }, cancelamento);
        return ResultadoDoRecorrente.Definido;
    }

    public async Task<ResultadoDoRecorrente> RemoverAsync(string descricao, CancellationToken cancelamento = default) =>
        await recorrentes.RemoverAsync(new RecorrenteDefinida(descricao ?? string.Empty).Chave, cancelamento)
            ? ResultadoDoRecorrente.Definido
            : ResultadoDoRecorrente.NaoEncontrado;
}
