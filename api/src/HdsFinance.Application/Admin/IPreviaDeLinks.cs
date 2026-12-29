namespace HdsFinance.Application.Admin;

/// <summary>O título e a foto que a própria página oferece para compartilhar. Tipo é o da imagem, como "image/jpeg".</summary>
public sealed record PreviaDoLink(string? Titulo, byte[]? Imagem, string? Tipo);

/// <summary>Porta: visita uma página pública. Nula quando o site recusa ou não oferece nada.</summary>
public interface IPreviaDeLinks
{
    Task<PreviaDoLink?> BuscarAsync(Uri endereco, CancellationToken cancelamento = default);
}
