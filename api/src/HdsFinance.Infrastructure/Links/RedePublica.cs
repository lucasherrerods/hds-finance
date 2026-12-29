using System.Net;
using System.Net.Sockets;

namespace HdsFinance.Infrastructure.Links;

/// <summary>
/// O endereço vem da pessoa, então a conexão só sai para a internet pública, nunca para a rede do servidor.
/// A checagem é no IP em que se conecta, a cada redirecionamento, e não no nome, que pode apontar para qualquer lugar.
/// </summary>
public static class RedePublica
{
    private static readonly IPNetwork[] Fechadas =
    [
        .. new[]
        {
            "0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16", "172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24",
            "192.88.99.0/24", "192.168.0.0/16", "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "224.0.0.0/3",
            "2001::/23", "2001:db8::/32", "2002::/16",
        }.Select(r => IPNetwork.Parse(r)),
    ];

    private static readonly IPNetwork Ipv6Global = IPNetwork.Parse("2000::/3");

    public static bool Permite(IPAddress ip)
    {
        ip = ip.IsIPv4MappedToIPv6 ? ip.MapToIPv4() : ip;
        return !Fechadas.Any(r => r.Contains(ip)) && (ip.AddressFamily == AddressFamily.InterNetwork || Ipv6Global.Contains(ip));
    }

    public static SocketsHttpHandler Cliente() => new()
    {
        AllowAutoRedirect = true,
        MaxAutomaticRedirections = 3,
        AutomaticDecompression = DecompressionMethods.All,
        UseCookies = false,
        UseProxy = false,
        ConnectCallback = ConectarAsync,
    };

    private static async ValueTask<Stream> ConectarAsync(SocketsHttpConnectionContext contexto, CancellationToken cancelamento)
    {
        var destino = contexto.DnsEndPoint;
        var ips = destino.Port is 80 or 443 ? (await Dns.GetHostAddressesAsync(destino.Host, cancelamento)).Where(Permite).ToArray() : [];
        if (ips.Length == 0)
        {
            throw new HttpRequestException("Endereço fora da internet pública.");
        }

        var tomada = new Socket(SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
        try
        {
            await tomada.ConnectAsync(ips, destino.Port, cancelamento);
            return new NetworkStream(tomada, ownsSocket: true);
        }
        catch
        {
            tomada.Dispose();
            throw;
        }
    }
}
