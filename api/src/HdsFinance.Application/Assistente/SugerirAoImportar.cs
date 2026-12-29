using HdsFinance.Domain;

namespace HdsFinance.Application.Assistente;

/// <summary>O que a pessoa escolheu sobre a IA. Sem nada guardado, tudo desligado.</summary>
public sealed record PreferenciasDaIa(bool SugerirAoImportar = false, bool ExplicarAporte = false);

/// <summary>Porta: as preferências da conta.</summary>
public interface IRepositorioDePreferencias
{
    Task<PreferenciasDaIa> ObterAsync(CancellationToken cancelamento = default);

    Task DefinirAsync(PreferenciasDaIa preferencias, CancellationToken cancelamento = default);
}

/// <summary>Lugares são os sem categoria; ComSugestao, quantos deles a IA soube classificar.</summary>
public sealed record SugestoesAoImportar(bool Ligado, int Lugares, int ComSugestao);

/// <summary>
/// Depois de incluir um extrato, conta o que ficou sem categoria e, só para quem ligou, já pede as sugestões.
/// Desligado, nenhuma descrição sai do servidor: a trava fica aqui, e não na tela.
/// </summary>
public sealed class SugerirAoImportar(IRepositorioDePreferencias preferencias, SugerirCategorias sugerir)
{
    public async Task<SugestoesAoImportar> ExecutarAsync(IReadOnlyList<Transacao> transacoes, CancellationToken cancelamento = default)
    {
        var ligado = (await preferencias.ObterAsync(cancelamento)).SugerirAoImportar;
        var lugares = sugerir.ContarLugares(transacoes);
        if (!ligado || lugares == 0)
        {
            return new SugestoesAoImportar(ligado, lugares, 0);
        }

        var sugestoes = await sugerir.ExecutarAsync(transacoes, null, cancelamento);
        return new SugestoesAoImportar(true, lugares, sugestoes.Itens.Count(i => i.Categoria is not null));
    }
}
