using FluentAssertions;
using HdsFinance.Application.Acesso;
using HdsFinance.Application.Assistente;

namespace HdsFinance.Application.Tests.Assistente;

public class MensageiroDoDonoTestes
{
    private sealed class CanalFalso : IMensageiro
    {
        public List<string> Enviados { get; } = [];

        public bool Configurado => true;

        public Task<bool> EnviarTextoAsync(string texto, CancellationToken cancelamento = default)
        {
            Enviados.Add(texto);
            return Task.FromResult(true);
        }

        public Task<bool> EnviarArquivoAsync(string nome, byte[] conteudo, string legenda, CancellationToken cancelamento = default)
        {
            Enviados.Add(nome);
            return Task.FromResult(true);
        }
    }

    [Fact]
    public async Task Fica_mudo_para_quem_nao_e_o_dono()
    {
        var canal = new CanalFalso();
        var usuario = new UsuarioAtual();
        usuario.Definir(Guid.NewGuid());
        var mensageiro = new MensageiroDoDono(canal, usuario);

        mensageiro.Configurado.Should().BeFalse();
        (await mensageiro.EnviarTextoAsync("oi")).Should().BeFalse();
        (await mensageiro.EnviarArquivoAsync("a.pdf", [1], "x")).Should().BeFalse();
        canal.Enviados.Should().BeEmpty();
    }

    [Fact]
    public async Task Entrega_para_o_dono()
    {
        var canal = new CanalFalso();
        var usuario = new UsuarioAtual();
        usuario.Definir(Guid.NewGuid(), dono: true);

        (await new MensageiroDoDono(canal, usuario).EnviarTextoAsync("oi")).Should().BeTrue();
        canal.Enviados.Should().Equal("oi");
    }
}
