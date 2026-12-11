using System.Buffers.Binary;
using System.Buffers.Text;
using System.Security.Cryptography;

namespace HdsFinance.Infrastructure.Notificacoes;

/// <summary>Cifra o aviso para um aparelho só (RFC 8291, aes128gcm): o serviço de push entrega sem conseguir ler.</summary>
internal static class CifraDoPush
{
    public const int TamanhoDoPonto = 65;
    public const int TamanhoDoSegredo = 16;
    private const int TamanhoDoSal = 16;
    private const int TamanhoDaMarca = 16;
    private const int TamanhoDoRegistro = 4096;

    public static byte[] Cifrar(byte[] texto, byte[] chaveDoAparelho, byte[] segredo)
    {
        using var remetente = ECDiffieHellman.Create(ECCurve.NamedCurves.nistP256);
        return Cifrar(texto, chaveDoAparelho, segredo, remetente, RandomNumberGenerator.GetBytes(TamanhoDoSal));
    }

    public static byte[] Cifrar(byte[] texto, byte[] chaveDoAparelho, byte[] segredo, ECDiffieHellman remetente, byte[] sal)
    {
        var chaveDoRemetente = Ponto(remetente.ExportParameters(false).Q);
        using var aparelho = ECDiffieHellman.Create(new ECParameters { Curve = ECCurve.NamedCurves.nistP256, Q = Ponto(chaveDoAparelho) });
        var comum = remetente.DeriveRawSecretAgreement(aparelho.PublicKey);

        byte[] contexto = [.. "WebPush: info\0"u8, .. chaveDoAparelho, .. chaveDoRemetente];
        var material = HKDF.DeriveKey(HashAlgorithmName.SHA256, comum, 32, segredo, contexto);
        var chave = HKDF.DeriveKey(HashAlgorithmName.SHA256, material, 16, sal, "Content-Encoding: aes128gcm\0"u8.ToArray());
        var nonce = HKDF.DeriveKey(HashAlgorithmName.SHA256, material, 12, sal, "Content-Encoding: nonce\0"u8.ToArray());

        // O 2 marca o último registro.
        byte[] aberto = [.. texto, 2];
        var cifrado = new byte[aberto.Length];
        var marca = new byte[TamanhoDaMarca];
        using var aes = new AesGcm(chave, TamanhoDaMarca);
        aes.Encrypt(nonce, aberto, cifrado, marca);

        var registro = new byte[4];
        BinaryPrimitives.WriteInt32BigEndian(registro, TamanhoDoRegistro);
        return [.. sal, .. registro, TamanhoDoPonto, .. chaveDoRemetente, .. cifrado, .. marca];
    }

    public static ECPoint Ponto(byte[] bytes) => new() { X = bytes[1..33], Y = bytes[33..TamanhoDoPonto] };

    public static byte[] Ponto(ECPoint ponto) => [4, .. ponto.X!, .. ponto.Y!];

    /// <summary>Nulo se o texto não é um ponto da curva P-256.</summary>
    public static byte[]? LerPonto(string texto)
    {
        if (Ler(texto) is not { Length: TamanhoDoPonto } bytes || bytes[0] != 4)
        {
            return null;
        }

        try
        {
            using var chave = ECDiffieHellman.Create(new ECParameters { Curve = ECCurve.NamedCurves.nistP256, Q = Ponto(bytes) });
            return bytes;
        }
        // No Windows, um ponto fora da curva vira "plataforma não suportada".
        catch (Exception e) when (e is CryptographicException or PlatformNotSupportedException)
        {
            return null;
        }
    }

    public static byte[]? Ler(string texto)
    {
        try
        {
            return Base64Url.DecodeFromChars(texto);
        }
        catch (FormatException)
        {
            return null;
        }
    }
}
