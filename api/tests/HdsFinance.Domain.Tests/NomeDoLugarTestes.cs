using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class NomeDoLugarTestes
{
    [Theory]
    [InlineData("Padaria Ficticia 01", "PADARIA FICTICIA")]
    [InlineData("Compra no debito: PAG*Padaria Fictícia", "PADARIA FICTICIA")]
    [InlineData("COMPRA NO ESTABELECIMENTO MP *PADARIA FICTICIA SAO PAULO BR", "PADARIA FICTICIA")]
    [InlineData("Padaria Ficticia Loja 12", "PADARIA FICTICIA")]
    [InlineData("Padaria Ficticia Parcela 2 de 3", "PADARIA FICTICIA")]
    public void Tira_numero_de_loja_cidade_maquininha_e_parcela(string descricao, string esperado) =>
        NomeDoLugar.De(descricao).Should().Be(esperado);

    [Theory]
    [InlineData("Pix enviado Fulano Ficticio 12", "PIX ENVIADO FULANO FICTICIO 12")]
    [InlineData("99 01", "99 01")]
    [InlineData("Compra no debito", "COMPRA NO DEBITO")]
    public void Transferencia_e_nome_curto_demais_ficam_como_vieram(string descricao, string esperado) =>
        NomeDoLugar.De(descricao).Should().Be(esperado);

    [Theory]
    [InlineData("Pix enviado: Fulano Ficticio", true)]
    [InlineData("TED enviada Fulano Ficticio", true)]
    [InlineData("Pix enviado: Fulano de Sá", true)]
    [InlineData("Transferência enviada pelo Pix - Fulana Ficticia", true)]
    [InlineData("Pix enviado: Mercadinho Ficticio Ltda", false)]
    [InlineData("Compra no debito Cantina Ficticia", false)]
    public void Reconhece_dinheiro_mandado_para_pessoa(string descricao, bool esperado) =>
        NomeDoLugar.PareceTransferenciaParaPessoa(descricao).Should().Be(esperado);
}
