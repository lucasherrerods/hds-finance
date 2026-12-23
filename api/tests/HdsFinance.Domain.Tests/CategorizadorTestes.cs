using FluentAssertions;

namespace HdsFinance.Domain.Tests;

public class CategorizadorTestes
{
    private static Transacao Gasto(string descricao, decimal valor = -10m) =>
        new(new DateOnly(2026, 10, 1), valor, descricao, TipoDeTransacao.Comum);

    private readonly Categorizador _categorizador = new(
    [
        new RegraDeCategoria("Alimentação", ["mercado", "padaria"]),
        new RegraDeCategoria("Transporte", ["uber", "posto"]),
    ]);

    [Theory]
    [InlineData("Compra no debito Mercado Exemplo", "Alimentação")]
    [InlineData("PADARIA DO BAIRRO", "Alimentação")]
    [InlineData("Uber *Viagem", "Transporte")]
    public void Encontra_a_categoria_pelas_palavras_da_descricao(string descricao, string esperada)
    {
        _categorizador.Categorizar(Gasto(descricao)).Should().Be(esperada);
    }

    [Theory]
    [InlineData("Livraria Central")]
    [InlineData("Supermercadinho")]
    public void Sem_regra_que_bata_fica_sem_categoria(string descricao)
    {
        _categorizador.Categorizar(Gasto(descricao)).Should().Be(Categorizador.SemCategoria);
    }

    [Fact]
    public void A_primeira_regra_que_bate_vence()
    {
        _categorizador.Categorizar(Gasto("Posto com mercado")).Should().Be("Alimentação");
    }

    [Theory]
    [InlineData("LATAM AIRLINES BRASIL", "Viagens")]
    [InlineData("Booking.com Hotel Exemplo", "Viagens")]
    [InlineData("Pix enviado Kaizen Gaming Brasil Ltda", "Apostas")]
    [InlineData("Pix enviado Betano", "Apostas")]
    [InlineData("Uber *trip", "Táxi e transporte privado urbano")]
    public void As_regras_padrao_reconhecem_viagens_e_apostas(string descricao, string esperada)
    {
        Categorizador.Padrao.Categorizar(Gasto(descricao)).Should().Be(esperada);
    }

    [Fact]
    public void Transferencia_pix_existe_para_escolher_mas_nenhum_pix_cai_nela_sozinho()
    {
        Categorizador.Padrao.Categorias.Should().Contain(["Viagens", "Apostas", "Transferência - Pix"]);
        Categorizador.Padrao.Categorizar(Gasto("Pix enviado Fulano Ficticio")).Should().Be(Categorizador.SemCategoria);
    }

    [Fact]
    public void As_regras_padrao_cobrem_gastos_comuns()
    {
        Categorizador.Padrao.Categorizar(Gasto("Pag*Ifood Restaurante")).Should().Be("Delivery de alimentos");
        Categorizador.Padrao.Categorizar(Gasto("Drogaria Exemplo")).Should().Be("Farmácia");
    }

    [Theory]
    [InlineData("IFD*IFOOD SAO PAULO")]
    [InlineData("PG *UBER TRIP")]
    [InlineData("MERCADO.EXEMPLO-LTDA")]
    public void Pontuacao_colada_nas_palavras_nao_atrapalha(string descricao)
    {
        Categorizador.Padrao.Categorizar(Gasto(descricao)).Should().NotBe(Categorizador.SemCategoria);
    }

    [Theory]
    [InlineData("Compra no debito Netflix.com", "Streaming de vídeo")]
    [InlineData("Compra no debito Amazon Prime Video", "Streaming de vídeo")]
    [InlineData("MERCADOLIVRE*LOJAFICTICIA", "Compras online")]
    [InlineData("Compra no debito Assai Atacadista", "Supermercado")]
    [InlineData("Pagamento efetuado Sabesp", "Contas da casa")]
    [InlineData("Compra no debito Drogasil", "Farmácia")]
    [InlineData("Compra no debito Sympla Ingresso", "Cinema e eventos")]
    [InlineData("Compra no debito Udemy Curso", "Cursos")]
    [InlineData("Compra no debito Petz Loja", "Pet shop e veterinário")]
    [InlineData("Tarifa IOF compra internacional", "Tarifas bancárias")]
    [InlineData("Pagamento IPVA 2026", "Impostos")]
    public void As_regras_padrao_reconhecem_os_nomes_mais_comuns(string descricao, string esperada)
    {
        Categorizador.Padrao.Categorizar(Gasto(descricao)).Should().Be(esperada);
    }

    [Fact]
    public void A_correcao_aprendida_vale_para_a_mesma_descricao_e_vence_as_regras()
    {
        var comCorrecao = _categorizador.ComAprendidas([new CategoriaAprendida("PIX ENVIADO JOAO S", "Moradia")]);

        comCorrecao.Categorizar(Gasto("Pix enviado João S.")).Should().Be("Moradia");
        comCorrecao.Categorizar(Gasto("Pix enviado Maria")).Should().Be(Categorizador.SemCategoria);
        comCorrecao.ComAprendidas([new CategoriaAprendida("Mercado Exemplo", "Lazer")])
            .Categorizar(Gasto("MERCADO EXEMPLO")).Should().Be("Lazer");
    }

    [Theory]
    [InlineData("Compra no debito Smart Fit 042", "Academia")]
    [InlineData("Compra no debito Burger King", "Restaurantes, bares e lanchonetes")]
    [InlineData("MC DONALDS SHOPPING", "Restaurantes, bares e lanchonetes")]
    [InlineData("Compra no debito Outback", "Restaurantes, bares e lanchonetes")]
    [InlineData("OXXO EXEMPLO", "Supermercado")]
    [InlineData("Sorveteria Exemplo", "Lanches e guloseimas")]
    [InlineData("99 *Corrida", "Táxi e transporte privado urbano")]
    [InlineData("Auto Posto Exemplo", "Combustível")]
    [InlineData("Compra no debito Renner", "Vestuário")]
    [InlineData("Leroy Merlin", "Compras")]
    [InlineData("Barbearia Exemplo", "Bem-estar")]
    [InlineData("Claude.ai Subscription", "Serviços digitais")]
    [InlineData("Pagamento efetuado Neoenergia", "Contas da casa")]
    public void As_regras_padrao_reconhecem_redes_e_servicos_do_dia_a_dia(string descricao, string esperada)
    {
        Categorizador.Padrao.Categorizar(Gasto(descricao)).Should().Be(esperada);
    }

    [Fact]
    public void A_correcao_vale_para_o_mesmo_lugar_com_outro_numero_ou_maquininha()
    {
        var comCorrecao = Categorizador.Padrao.ComAprendidas([new CategoriaAprendida("Compra no debito Cantina Ficticia 01", "Jogos")]);

        comCorrecao.Categorizar(Gasto("PAG*CANTINA FICTICIA 02")).Should().Be("Jogos");
        comCorrecao.Categorizar(Gasto("Cantina Ficticia do Porto")).Should().Be(Categorizador.SemCategoria);
    }

    [Fact]
    public void Com_o_mesmo_lugar_em_duas_categorias_so_vale_a_descricao_igual()
    {
        var comCorrecoes = Categorizador.Padrao.ComAprendidas(
            [new CategoriaAprendida("Cantina Ficticia 01", "Jogos"), new CategoriaAprendida("Cantina Ficticia 02", "Livros")]);

        comCorrecoes.Categorizar(Gasto("Cantina Ficticia 02")).Should().Be("Livros");
        comCorrecoes.Categorizar(Gasto("Cantina Ficticia 03")).Should().Be(Categorizador.SemCategoria);
    }

    [Fact]
    public void A_chave_da_correcao_ignora_acento_caixa_e_pontuacao()
    {
        Categorizador.ChaveDaDescricao("Pix enviado: João S.").Should().Be(Categorizador.ChaveDaDescricao("PIX ENVIADO JOAO S"));
    }

    [Fact]
    public void Lista_as_categorias_possiveis_para_escolher()
    {
        _categorizador.Categorias.Should().StartWith(["Alimentação", "Transporte", Emprestimo.Categoria]);
        _categorizador.Categorias.Should().EndWith(Categorizador.SemCategoria);
        _categorizador.Categorias.Should().OnlyHaveUniqueItems();
    }

    [Fact]
    public void Toda_categoria_dos_grupos_pode_ser_escolhida_mesmo_sem_regra()
    {
        _categorizador.Categorias.Should().Contain(GruposDeCategoria.Todos.SelectMany(g => g.Categorias));
    }
}
