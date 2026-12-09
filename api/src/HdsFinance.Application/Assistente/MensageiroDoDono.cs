using HdsFinance.Application.Acesso;

namespace HdsFinance.Application.Assistente;

/// <summary>O Telegram configurado é um chat só, o do dono: para qualquer outra conta, ele fica mudo.</summary>
public sealed class MensageiroDoDono(IMensageiro canal, UsuarioAtual usuario) : IMensageiro
{
    public bool Configurado => usuario.Dono && canal.Configurado;

    public Task<bool> EnviarTextoAsync(string texto, CancellationToken cancelamento = default) =>
        Configurado ? canal.EnviarTextoAsync(texto, cancelamento) : Task.FromResult(false);

    public Task<bool> EnviarArquivoAsync(string nome, byte[] conteudo, string legenda, CancellationToken cancelamento = default) =>
        Configurado ? canal.EnviarArquivoAsync(nome, conteudo, legenda, cancelamento) : Task.FromResult(false);
}
