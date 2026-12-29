using System.Net;
using System.Text;
using FluentAssertions;
using HdsFinance.Infrastructure.Links;

namespace HdsFinance.Infrastructure.Tests.Links;

public class PreviaDeLinksTestes
{
    private static readonly Uri Anuncio = new("https://exemplo.com/carro");
    private static readonly byte[] Foto = [1, 2, 3];

    private sealed class Site(Dictionary<string, (string Tipo, byte[] Corpo)> paginas) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage pedido, CancellationToken cancelamento)
        {
            if (!paginas.TryGetValue(pedido.RequestUri!.ToString(), out var pagina))
            {
                return Task.FromResult(new HttpResponseMessage(HttpStatusCode.Forbidden) { RequestMessage = pedido });
            }

            var conteudo = new ByteArrayContent(pagina.Corpo);
            conteudo.Headers.ContentType = new(pagina.Tipo);
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = conteudo, RequestMessage = pedido });
        }
    }

    private static PreviaDeLinks Com(string html, string tipo = "image/jpeg", byte[]? foto = null) => new(new HttpClient(new Site(new()
    {
        [Anuncio.ToString()] = ("text/html", Encoding.UTF8.GetBytes(html)),
        ["https://exemplo.com/foto.jpg?a=1&b=2"] = (tipo, foto ?? Foto),
    })));

    [Fact]
    public async Task Le_titulo_e_foto_com_atributos_em_qualquer_ordem()
    {
        var previa = await Com("""<head><meta content="Carro &amp; cia d'água" property="og:title"/><meta property='og:image' content='/foto.jpg?a=1&amp;b=2'></head>""").BuscarAsync(Anuncio);

        previa!.Titulo.Should().Be("Carro & cia d'água");
        previa.Imagem.Should().Equal(Foto);
        previa.Tipo.Should().Be("image/jpeg");
    }

    [Fact]
    public async Task Imagem_grande_demais_ou_que_pode_trazer_codigo_fica_de_fora()
    {
        const string html = """<meta property="og:title" content="Carro"><meta property="og:image" content="/foto.jpg?a=1&b=2">""";

        (await Com(html, "image/svg+xml").BuscarAsync(Anuncio))!.Imagem.Should().BeNull();
        (await Com(html, foto: new byte[PreviaDeLinks.MaximoDaImagem + 1]).BuscarAsync(Anuncio))!.Imagem.Should().BeNull();
    }

    [Fact]
    public async Task Pagina_recusada_ou_sem_marcas_nao_tem_previa()
    {
        (await Com("<p>nada</p>").BuscarAsync(Anuncio)).Should().BeNull();
        (await Com(string.Empty).BuscarAsync(new Uri("https://exemplo.com/outra"))).Should().BeNull();
    }

    [Theory]
    [InlineData("8.8.8.8", true)]
    [InlineData("2606:4700::1111", true)]
    [InlineData("127.0.0.1", false)]
    [InlineData("10.1.2.3", false)]
    [InlineData("172.20.0.1", false)]
    [InlineData("192.168.0.1", false)]
    [InlineData("169.254.169.254", false)]
    [InlineData("100.64.0.1", false)]
    [InlineData("0.0.0.0", false)]
    [InlineData("255.255.255.255", false)]
    [InlineData("::1", false)]
    [InlineData("::ffff:127.0.0.1", false)]
    [InlineData("fd00::1", false)]
    [InlineData("fe80::1", false)]
    [InlineData("64:ff9b::7f00:1", false)]
    [InlineData("2002:7f00:1::", false)]
    public void So_conecta_na_internet_publica(string ip, bool permite) => RedePublica.Permite(IPAddress.Parse(ip)).Should().Be(permite);

    [Theory]
    [InlineData("http://127.0.0.1/")]
    [InlineData("http://localhost/")]
    [InlineData("http://8.8.8.8:8080/")]
    public async Task O_cliente_recusa_a_rede_do_servidor_e_portas_diferentes(string endereco)
    {
        using var cliente = new HttpClient(RedePublica.Cliente());

        await cliente.Invoking(c => c.GetAsync(endereco)).Should().ThrowAsync<HttpRequestException>().WithMessage("*fora da internet*");
    }
}
