using System.Buffers.Text;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using FluentAssertions;
using HdsFinance.Application.Admin;
using HdsFinance.Infrastructure.Notificacoes;
using Microsoft.Extensions.Time.Testing;

namespace HdsFinance.Infrastructure.Tests.Notificacoes;

public class CanalWebPushTestes
{
    // Os valores do exemplo da RFC 8291, seção 5.
    private const string ChaveDoExemplo = "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4";
    private const string SegredoDoExemplo = "BTBZMqHH6r4Tts7J_aSIgg";

    private static readonly Aparelho Celular = new("https://web.push.apple.com/abc", ChaveDoExemplo, SegredoDoExemplo);
    private static readonly Aviso Aviso = new("Limite perto do fim", "Transporte passou de 80%.", "/painel/categorias");
    private static readonly DateTimeOffset Agora = new(2026, 12, 10, 12, 0, 0, TimeSpan.Zero);

    private static (CanalWebPush Canal, ServidorFalso Servidor, string? Publica) Montar(HttpStatusCode status = HttpStatusCode.Created, bool comChaves = true)
    {
        var (publica, privada) = ChavesDoPush.Gerar();
        var servidor = new ServidorFalso(status);
        var chaves = comChaves ? ChavesDoPush.De(new OpcoesDoPush { ChavePublica = publica, ChavePrivada = privada }) : null;
        return (new CanalWebPush(new HttpClient(servidor), new ConfiguracaoDoPush(chaves), new FakeTimeProvider(Agora)), servidor, publica);
    }

    [Fact]
    public void Cifra_igual_ao_exemplo_da_rfc_8291()
    {
        var publica = Base64Url.DecodeFromChars("BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8");
        using var remetente = ECDiffieHellman.Create(new ECParameters
        {
            Curve = ECCurve.NamedCurves.nistP256,
            Q = CifraDoPush.Ponto(publica),
            D = Base64Url.DecodeFromChars("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"),
        });

        var cifrado = CifraDoPush.Cifrar(
            Encoding.UTF8.GetBytes("When I grow up, I want to be a watermelon"),
            Base64Url.DecodeFromChars(ChaveDoExemplo),
            Base64Url.DecodeFromChars(SegredoDoExemplo),
            remetente,
            Base64Url.DecodeFromChars("DGv6ra1nlYgDCS1FRnbzlw"));

        Base64Url.EncodeToString(cifrado).Should().Be(
            "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
    }

    [Fact]
    public async Task Manda_cifrado_e_assinado_para_o_servico_do_aparelho()
    {
        var (canal, servidor, publica) = Montar();

        (await canal.EnviarAsync(Celular, Aviso)).Should().Be(EntregaDoAviso.Entregue);

        var requisicao = servidor.Requisicao!;
        requisicao.RequestUri.Should().Be(new Uri(Celular.Endereco));
        requisicao.Headers.GetValues("TTL").Should().Equal("86400");
        servidor.Corpo.Should().NotContain("Transporte");
        requisicao.Headers.Authorization!.Scheme.Should().Be("vapid");
        var partes = requisicao.Headers.Authorization.Parameter!.Split(", ");
        partes[1].Should().Be($"k={publica}");

        var jwt = partes[0][2..].Split('.');
        using var chave = ECDsa.Create(new ECParameters { Curve = ECCurve.NamedCurves.nistP256, Q = CifraDoPush.Ponto(Base64Url.DecodeFromChars(publica)) });
        chave.VerifyData(Encoding.ASCII.GetBytes($"{jwt[0]}.{jwt[1]}"), Base64Url.DecodeFromChars(jwt[2]), HashAlgorithmName.SHA256).Should().BeTrue();
        using var conteudo = JsonDocument.Parse(Base64Url.DecodeFromChars(jwt[1]));
        conteudo.RootElement.GetProperty("aud").GetString().Should().Be("https://web.push.apple.com");
        conteudo.RootElement.GetProperty("exp").GetInt64().Should().Be(Agora.AddHours(12).ToUnixTimeSeconds());
        conteudo.RootElement.GetProperty("sub").GetString().Should().StartWith("https://");
    }

    [Theory]
    [InlineData(HttpStatusCode.Gone, EntregaDoAviso.Expirado)]
    [InlineData(HttpStatusCode.NotFound, EntregaDoAviso.Expirado)]
    [InlineData(HttpStatusCode.Forbidden, EntregaDoAviso.Falhou)]
    public async Task Recusa_do_servico_diz_se_o_aparelho_ainda_vale(HttpStatusCode status, EntregaDoAviso esperada) =>
        (await Montar(status).Canal.EnviarAsync(Celular, Aviso)).Should().Be(esperada);

    [Theory]
    [InlineData("https://fcm.googleapis.com/fcm/send/abc", true)]
    [InlineData("https://updates.push.services.mozilla.com/wpush/v2/abc", true)]
    [InlineData("http://web.push.apple.com/abc", false)]
    [InlineData("https://web.push.apple.com:8443/abc", false)]
    [InlineData("https://localhost/abc", false)]
    [InlineData("https://169.254.169.254/latest", false)]
    [InlineData("https://falsopush.apple.com.exemplo.com/abc", false)]
    [InlineData("https://xfcm.googleapis.com/abc", false)]
    [InlineData("", false)]
    public void So_aceita_servicos_de_push_conhecidos(string endereco, bool aceita) =>
        Montar().Canal.Aceita(Celular with { Endereco = endereco }).Should().Be(aceita);

    [Fact]
    public void Recusa_chaves_que_nao_servem_para_cifrar()
    {
        var canal = Montar().Canal;

        canal.Aceita(Celular with { ChavePublica = "curta" }).Should().BeFalse();
        canal.Aceita(Celular with { ChavePublica = Base64Url.EncodeToString([4, .. new byte[64]]) }).Should().BeFalse();
        canal.Aceita(Celular with { Segredo = "não é base64" }).Should().BeFalse();
    }

    [Fact]
    public async Task Sem_chaves_configuradas_nao_manda_nada()
    {
        var (canal, servidor, _) = Montar(comChaves: false);

        canal.ChavePublica.Should().BeNull();
        (await canal.EnviarAsync(Celular, Aviso)).Should().Be(EntregaDoAviso.Falhou);
        servidor.Requisicao.Should().BeNull();
    }

    [Fact]
    public void Chaves_que_nao_formam_um_par_param_na_subida()
    {
        var trocadas = () => ChavesDoPush.De(new OpcoesDoPush { ChavePublica = ChavesDoPush.Gerar().Publica, ChavePrivada = ChavesDoPush.Gerar().Privada });

        trocadas.Should().Throw<InvalidOperationException>().WithMessage("*chaves-de-notificacao*");
        ChavesDoPush.De(new OpcoesDoPush()).Should().BeNull();
    }
}
