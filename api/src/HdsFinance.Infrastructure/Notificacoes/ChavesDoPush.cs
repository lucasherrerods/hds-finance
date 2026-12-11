using System.Buffers.Text;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace HdsFinance.Infrastructure.Notificacoes;

/// <summary>Configuração das notificações no celular. A chave privada vem de variável de ambiente ou `dotnet user-secrets`.</summary>
public sealed class OpcoesDoPush
{
    public const string Secao = "Notificacoes";
    public const string ContatoPadrao = "https://github.com/lucasherrerods/hds-finance";

    public string? ChavePublica { get; set; }

    public string? ChavePrivada { get; set; }

    /// <summary>Um endereço https ou mailto com que o serviço de push fala com quem opera o site.</summary>
    public string? Contato { get; set; }
}

/// <summary>O par de chaves que identifica este servidor para os serviços de push (VAPID, RFC 8292).</summary>
public sealed class ChavesDoPush
{
    private static readonly TimeSpan Validade = TimeSpan.FromHours(12);
    private readonly ECParameters _par;
    private readonly string _contato;

    private ChavesDoPush(string publica, ECParameters par, string contato)
    {
        Publica = publica;
        _par = par;
        _contato = contato;
    }

    public string Publica { get; }

    /// <summary>Nulo sem chaves. Chaves erradas param a api na subida, em vez de falhar caladas em cada aviso.</summary>
    public static ChavesDoPush? De(OpcoesDoPush? opcoes)
    {
        if (string.IsNullOrWhiteSpace(opcoes?.ChavePublica) || string.IsNullOrWhiteSpace(opcoes.ChavePrivada))
        {
            return null;
        }

        var publica = opcoes.ChavePublica.Trim();
        if (CifraDoPush.LerPonto(publica) is not { } ponto
            || CifraDoPush.Ler(opcoes.ChavePrivada.Trim()) is not { Length: 32 } privada
            || new ECParameters { Curve = ECCurve.NamedCurves.nistP256, Q = CifraDoPush.Ponto(ponto), D = privada } is var par && !FormamPar(par))
        {
            throw new InvalidOperationException(
                "Notificacoes:ChavePublica e Notificacoes:ChavePrivada não formam um par válido: gere outro com `chaves-de-notificacao`, na CLI.");
        }

        return new ChavesDoPush(publica, par, string.IsNullOrWhiteSpace(opcoes.Contato) ? OpcoesDoPush.ContatoPadrao : opcoes.Contato);
    }

    public static (string Publica, string Privada) Gerar()
    {
        using var chave = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var par = chave.ExportParameters(true);
        return (Base64Url.EncodeToString(CifraDoPush.Ponto(par.Q)), Base64Url.EncodeToString(par.D));
    }

    /// <summary>O que prova ao serviço de push quem está mandando; vale só para o serviço desse endereço.</summary>
    public string Autorizacao(Uri endereco, DateTimeOffset agora)
    {
        var cabecalho = Base64Url.EncodeToString("""{"typ":"JWT","alg":"ES256"}"""u8);
        var conteudo = Base64Url.EncodeToString(JsonSerializer.SerializeToUtf8Bytes(new
        {
            aud = endereco.GetLeftPart(UriPartial.Authority),
            exp = agora.Add(Validade).ToUnixTimeSeconds(),
            sub = _contato,
        }));
        using var chave = ECDsa.Create(_par);
        var assinatura = chave.SignData(Encoding.ASCII.GetBytes($"{cabecalho}.{conteudo}"), HashAlgorithmName.SHA256);
        return $"t={cabecalho}.{conteudo}.{Base64Url.EncodeToString(assinatura)}, k={Publica}";
    }

    // Assinar e conferir pega as chaves trocadas, que algumas plataformas importam sem reclamar.
    private static bool FormamPar(ECParameters par)
    {
        try
        {
            byte[] prova = [1];
            using var privada = ECDsa.Create(par);
            using var publica = ECDsa.Create(new ECParameters { Curve = par.Curve, Q = par.Q });
            return publica.VerifyData(prova, privada.SignData(prova, HashAlgorithmName.SHA256), HashAlgorithmName.SHA256);
        }
        catch (Exception e) when (e is CryptographicException or PlatformNotSupportedException)
        {
            return false;
        }
    }
}
