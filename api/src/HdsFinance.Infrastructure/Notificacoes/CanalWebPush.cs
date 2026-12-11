using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using HdsFinance.Application.Admin;

namespace HdsFinance.Infrastructure.Notificacoes;

/// <summary>Sem chaves configuradas, as notificações ficam desligadas.</summary>
public sealed record ConfiguracaoDoPush(ChavesDoPush? Chaves);

/// <summary>Manda o aviso pelo serviço de push do navegador (Apple, Google, Mozilla ou Microsoft), cifrado para o aparelho.</summary>
public sealed class CanalWebPush(HttpClient cliente, ConfiguracaoDoPush configuracao, TimeProvider tempo) : ICanalDePush
{
    private const int TamanhoMaximoDoEndereco = 1000;

    // Um dia: depois disso o aviso já não ajuda, e o aparelho desligado não recebe uma pilha deles ao ligar.
    private const string SegundosDeValidade = "86400";

    private static readonly string[] Servicos =
        ["push.apple.com", "fcm.googleapis.com", "push.services.mozilla.com", "notify.windows.com"];

    public string? ChavePublica => configuracao.Chaves?.Publica;

    public bool Aceita(Aparelho aparelho) =>
        aparelho.Endereco.Length <= TamanhoMaximoDoEndereco
        && Uri.TryCreate(aparelho.Endereco, UriKind.Absolute, out var endereco)
        && endereco.Scheme == Uri.UriSchemeHttps && endereco.IsDefaultPort && endereco.UserInfo.Length == 0
        && Servicos.Any(s => endereco.Host == s || endereco.Host.EndsWith($".{s}", StringComparison.Ordinal))
        && CifraDoPush.LerPonto(aparelho.ChavePublica) is not null
        && CifraDoPush.Ler(aparelho.Segredo) is { Length: CifraDoPush.TamanhoDoSegredo };

    public async Task<EntregaDoAviso> EnviarAsync(Aparelho aparelho, Aviso aviso, CancellationToken cancelamento = default)
    {
        if (configuracao.Chaves is not { } chaves || !Aceita(aparelho))
        {
            return EntregaDoAviso.Falhou;
        }

        var endereco = new Uri(aparelho.Endereco);
        var texto = JsonSerializer.SerializeToUtf8Bytes(new { titulo = aviso.Titulo, texto = aviso.Texto, pagina = aviso.Pagina });
        using var conteudo = new ByteArrayContent(
            CifraDoPush.Cifrar(texto, CifraDoPush.Ler(aparelho.ChavePublica)!, CifraDoPush.Ler(aparelho.Segredo)!));
        conteudo.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        conteudo.Headers.ContentEncoding.Add("aes128gcm");
        using var requisicao = new HttpRequestMessage(HttpMethod.Post, endereco) { Content = conteudo };
        requisicao.Headers.Authorization = new AuthenticationHeaderValue("vapid", chaves.Autorizacao(endereco, tempo.GetUtcNow()));
        requisicao.Headers.Add("TTL", SegundosDeValidade);

        try
        {
            using var resposta = await cliente.SendAsync(requisicao, cancelamento);
            return resposta.IsSuccessStatusCode ? EntregaDoAviso.Entregue
                : resposta.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.Gone ? EntregaDoAviso.Expirado
                : EntregaDoAviso.Falhou;
        }
        catch (HttpRequestException)
        {
            return EntregaDoAviso.Falhou;
        }
        catch (OperationCanceledException) when (!cancelamento.IsCancellationRequested)
        {
            // O serviço demorou demais. A compra ou o extrato já estão guardados: o aviso não pode derrubar a resposta.
            return EntregaDoAviso.Falhou;
        }
    }
}
