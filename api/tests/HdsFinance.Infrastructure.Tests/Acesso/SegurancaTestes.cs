using FluentAssertions;
using HdsFinance.Infrastructure.Acesso;
using Microsoft.Extensions.Time.Testing;

namespace HdsFinance.Infrastructure.Tests.Acesso;

public class AssinadorHmacTestes
{
    private readonly AssinadorHmac _assinador = new("uma-chave-ficticia-com-tamanho-suficiente");

    [Fact]
    public void Abre_o_que_ele_mesmo_assinou()
    {
        _assinador.Abrir(_assinador.Assinar("confirmado|abc|123")).Should().Be("confirmado|abc|123");
    }

    [Fact]
    public void Recusa_token_alterado()
    {
        var token = _assinador.Assinar("confirmado|abc|123");
        var alterado = "X" + token[1..];

        _assinador.Abrir(alterado).Should().BeNull();
        _assinador.Abrir("sem-ponto").Should().BeNull();
        _assinador.Abrir("").Should().BeNull();
    }

    [Fact]
    public void Recusa_token_assinado_com_outra_chave()
    {
        var token = new AssinadorHmac("outra-chave-ficticia-com-tamanho-suficiente").Assinar("confirmado|abc|123");

        _assinador.Abrir(token).Should().BeNull();
    }

    [Fact]
    public void O_resumo_depende_da_chave()
    {
        _assinador.Resumir("a@b.com|123456").Should().Be(_assinador.Resumir("a@b.com|123456"))
            .And.NotBe(new AssinadorHmac("outra-chave-ficticia-com-tamanho-suficiente").Resumir("a@b.com|123456"));
    }

    [Fact]
    public void Chave_curta_demais_e_recusada()
    {
        var criar = () => new AssinadorHmac("curta");

        criar.Should().Throw<ArgumentException>();
    }
}
