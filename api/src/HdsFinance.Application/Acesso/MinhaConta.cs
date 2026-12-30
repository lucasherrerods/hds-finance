using HdsFinance.Application.Admin;
using HdsFinance.Application.Assistente;
using HdsFinance.Application.Categorias;
using HdsFinance.Application.Extratos;
using HdsFinance.Domain;

namespace HdsFinance.Application.Acesso;

/// <summary>Tudo o que a conta guardou, para a pessoa levar consigo.</summary>
public sealed record DadosDaConta(
    Usuario Usuario,
    IReadOnlyList<Transacao> Transacoes,
    IReadOnlyDictionary<string, decimal> Orcamentos,
    IReadOnlyList<RecorrenteDefinida> Recorrentes,
    IReadOnlyList<CategoriaAprendida> CategoriasAprendidas,
    IReadOnlyList<AparelhoSalvo> Aparelhos,
    IReadOnlyList<TipoDeAviso> AvisosDesligados,
    IReadOnlyList<AvisoEnviado> AvisosEnviados,
    EstadoDoBanco? ConexaoComBanco,
    IReadOnlyList<Objetivo> Objetivos,
    PreferenciasDaIa Preferencias,
    PosicaoNaB3? PosicaoNaB3,
    CustosDaCarteira Custos,
    ConfiguracaoDoAporte Aporte,
    IReadOnlyList<PlanoDeAporte> PlanosDeAporte);

/// <summary>Os direitos de quem tem conta: ver e levar os próprios dados, e apagar a conta com tudo dentro.</summary>
public sealed class MinhaConta(
    UsuarioAtual usuario,
    IRepositorioDeUsuarios usuarios,
    IRepositorioDeTransacoes transacoes,
    IRepositorioDeOrcamentos orcamentos,
    IRepositorioDeRecorrentes recorrentes,
    ICategoriasAprendidas aprendidas,
    IRepositorioDeAparelhos aparelhos,
    IRepositorioDeAvisosDesligados avisosDesligados,
    IRegistroDeAvisos avisosEnviados,
    IRepositorioDoBanco banco,
    IRepositorioDeObjetivos objetivos,
    IRepositorioDePreferencias preferencias,
    IRepositorioDePosicao posicao,
    IRepositorioDeAportes aportes)
{
    public async Task<Usuario?> UsuarioAsync(CancellationToken cancelamento = default) =>
        usuario.Definido ? await usuarios.ObterAsync(usuario.Id, cancelamento) : null;

    public async Task<DadosDaConta?> ExportarAsync(CancellationToken cancelamento = default) =>
        await UsuarioAsync(cancelamento) is { } conta
            ? new DadosDaConta(
                conta,
                await transacoes.ListarAsync(cancelamento),
                await orcamentos.ListarAsync(cancelamento),
                await recorrentes.ListarAsync(cancelamento),
                await aprendidas.ListarAsync(cancelamento),
                await aparelhos.ListarAsync(cancelamento),
                await avisosDesligados.ListarAsync(cancelamento),
                await avisosEnviados.ListarAsync(cancelamento),
                await banco.ObterAsync(cancelamento),
                await objetivos.ListarAsync(cancelamento),
                await preferencias.ObterAsync(cancelamento),
                await posicao.ObterAsync(cancelamento),
                await posicao.CustosAsync(cancelamento),
                await aportes.ConfiguracaoAsync(cancelamento),
                await aportes.PlanosAsync(cancelamento))
            : null;

    public async Task<bool> ApagarAsync(CancellationToken cancelamento = default)
    {
        if (!usuario.Definido)
        {
            return false;
        }

        await usuarios.ApagarAsync(usuario.Id, cancelamento);
        return true;
    }
}
