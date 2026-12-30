using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using HdsFinance.Application.Admin;
using HdsFinance.Domain;
using HdsFinance.Infrastructure.Extratos;
using Microsoft.Extensions.Options;

namespace HdsFinance.Infrastructure.Bancos;

public sealed class OpcoesDoPluggy
{
    public const string Secao = "Pluggy";
    public const string EnderecoPadrao = "https://api.pluggy.ai/";

    public string? ClientId { get; set; }

    public string? ClientSecret { get; set; }

    /// <summary>O id da conexão com o banco, copiado do Pluggy Passport.</summary>
    public string? ItemId { get; set; }

    public TimeSpan EsperaParaRepetir { get; set; } = TimeSpan.FromSeconds(2);

    public bool Configurado => !string.IsNullOrWhiteSpace(ClientId) && !string.IsNullOrWhiteSpace(ClientSecret) && Guid.TryParse(ItemId, out _);
}

/// <summary>
/// Lê a conta do dono pelo Open Finance, no acesso pessoal e gratuito do Pluggy Passport. É só leitura, e a senha do banco nunca passa por aqui:
/// a pessoa autoriza no próprio banco. Documento de quem pagou ou recebeu não sai deste adaptador.
/// </summary>
public sealed class ConexaoPluggy(HttpClient cliente, IOptions<OpcoesDoPluggy> opcoes, TimeProvider tempo) : IConexaoComBanco
{
    private const int MaximoDePaginas = 50;
    private const int TamanhoDaDescricao = 200;

    public bool Configurada => opcoes.Value.Configurado;

    public async Task<LeituraDoBanco> LerAsync(DateOnly desde, CancellationToken cancelamento = default)
    {
        if (!Configurada)
        {
            return new LeituraDoBanco.Falhou(FalhaDoBanco.ChaveRecusada);
        }

        try
        {
            return await LerTudoAsync(desde, cancelamento);
        }
        catch (RecusaDoPluggy recusa)
        {
            return new LeituraDoBanco.Falhou(recusa.Motivo);
        }
        catch (Exception erro) when (erro is HttpRequestException or JsonException || (erro is OperationCanceledException && !cancelamento.IsCancellationRequested))
        {
            return new LeituraDoBanco.Falhou(FalhaDoBanco.ForaDoAr);
        }
    }

    private async Task<LeituraDoBanco> LerTudoAsync(DateOnly desde, CancellationToken cancelamento)
    {
        var chave = await EntrarAsync(cancelamento);
        var item = Uri.EscapeDataString(opcoes.Value.ItemId!.Trim());
        var conexao = await PedirAsync<Item>($"items/{item}", chave, cancelamento);
        if (conexao.Status is "LOGIN_ERROR" or "WAITING_USER_INPUT" || conexao.ConsentExpiresAt <= tempo.GetUtcNow())
        {
            return new LeituraDoBanco.Falhou(FalhaDoBanco.AutorizacaoVencida);
        }

        // Sem data de leitura, o banco ainda não foi consultado nenhuma vez.
        if (conexao.LastUpdatedAt is not { } lidoEm)
        {
            return new LeituraDoBanco.Falhou(FalhaDoBanco.ForaDoAr);
        }

        var contas = await TodasAsync<Conta>($"accounts?itemId={item}", chave, cancelamento);
        var corrente = contas.FirstOrDefault(c => c is { Type: "BANK", Subtype: "CHECKING_ACCOUNT" }) ?? contas.FirstOrDefault(c => c.Type == "BANK");
        ContaLida? conta = null;
        if (corrente is not null)
        {
            var lancamentos = await LancamentosAsync(corrente, desde, chave, cancelamento);
            conta = new ContaLida(corrente.Balance is { } saldo ? Math.Round(saldo, 2) : null, lancamentos.Select(DaConta).ToList());
        }

        var doCartao = new List<LancamentoLido>();
        var faturas = new List<FaturaLida>();
        var cartoes = contas.Where(c => c.Type == "CREDIT").ToList();
        foreach (var cartao in cartoes)
        {
            doCartao.AddRange((await LancamentosAsync(cartao, desde, chave, cancelamento)).Select(DoCartao));
            faturas.AddRange((await TodasAsync<Bill>($"bills?accountId={Uri.EscapeDataString(cartao.Id)}", chave, cancelamento))
                .Where(f => f.DueDate is not null && f.TotalAmount is not null)
                .Select(f => new FaturaLida(f.Id, Dia(f.DueDate!.Value), Math.Round(f.TotalAmount!.Value, 2))));
        }

        var investimentos = await TodasAsync<Investimento>($"investments?itemId={item}", chave, cancelamento);
        return new LeituraDoBanco.Lida(
            lidoEm,
            conexao.ConsentExpiresAt,
            conta,
            cartoes.Count == 0 ? null : new CartaoLido(doCartao, faturas),
            investimentos.Where(i => i.Status is null or "ACTIVE").Select(Ativo).ToList());
    }

    private async Task<string> EntrarAsync(CancellationToken cancelamento)
    {
        using var resposta = await EnviarAsync(
            () => new HttpRequestMessage(HttpMethod.Post, "auth")
            {
                Content = JsonContent.Create(new { clientId = opcoes.Value.ClientId!.Trim(), clientSecret = opcoes.Value.ClientSecret!.Trim() }),
            },
            cancelamento);
        // Um 400 aqui também é chave: o serviço recusa o formato dela.
        if (resposta.StatusCode is HttpStatusCode.BadRequest)
        {
            throw new RecusaDoPluggy(FalhaDoBanco.ChaveRecusada);
        }

        return (await LerJsonAsync<Entrada>(resposta, cancelamento)).ApiKey;
    }

    private async Task<IReadOnlyList<Lancamento>> LancamentosAsync(Conta conta, DateOnly desde, string chave, CancellationToken cancelamento)
    {
        var todos = new List<Lancamento>();
        var consulta = $"?accountId={Uri.EscapeDataString(conta.Id)}&dateFrom={desde.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)}";
        for (var pagina = 0; pagina < MaximoDePaginas; pagina++)
        {
            var lida = await PedirAsync<PaginaComCursor>($"v2/transactions{consulta}", chave, cancelamento);
            todos.AddRange(lida.Results);
            // Só os parâmetros da próxima página: o endereço é sempre o nosso.
            if (lida.Next?.IndexOf('?', StringComparison.Ordinal) is not { } inicio || inicio < 0)
            {
                return todos;
            }

            consulta = lida.Next[inicio..];
        }

        throw new RecusaDoPluggy(FalhaDoBanco.ForaDoAr);
    }

    private async Task<IReadOnlyList<T>> TodasAsync<T>(string caminho, string chave, CancellationToken cancelamento)
    {
        var todas = new List<T>();
        for (var pagina = 1; pagina <= MaximoDePaginas; pagina++)
        {
            var lida = await PedirAsync<Pagina<T>>($"{caminho}&page={pagina}", chave, cancelamento);
            todas.AddRange(lida.Results);
            if (pagina >= lida.TotalPages)
            {
                break;
            }
        }

        return todas;
    }

    private async Task<T> PedirAsync<T>(string caminho, string chave, CancellationToken cancelamento)
    {
        using var resposta = await EnviarAsync(
            () =>
            {
                var pedido = new HttpRequestMessage(HttpMethod.Get, caminho);
                pedido.Headers.Add("X-API-KEY", chave);
                return pedido;
            },
            cancelamento);
        return await LerJsonAsync<T>(resposta, cancelamento);
    }

    /// <summary>Repete uma vez quando o serviço pede calma ou falha sozinho.</summary>
    private async Task<HttpResponseMessage> EnviarAsync(Func<HttpRequestMessage> montar, CancellationToken cancelamento)
    {
        using var pedido = montar();
        var resposta = await cliente.SendAsync(pedido, cancelamento);
        if (resposta.StatusCode is not HttpStatusCode.TooManyRequests && (int)resposta.StatusCode < 500)
        {
            return resposta;
        }

        resposta.Dispose();
        await Task.Delay(opcoes.Value.EsperaParaRepetir, cancelamento);
        using var outro = montar();
        return await cliente.SendAsync(outro, cancelamento);
    }

    private static async Task<T> LerJsonAsync<T>(HttpResponseMessage resposta, CancellationToken cancelamento)
    {
        if (resposta.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden)
        {
            throw new RecusaDoPluggy(FalhaDoBanco.ChaveRecusada);
        }

        resposta.EnsureSuccessStatusCode();
        return await resposta.Content.ReadFromJsonAsync<T>(cancelamento) ?? throw new JsonException();
    }

    private LancamentoLido DaConta(Lancamento l) => Ler(l, sinal: 1) with
    {
        DeInvestimento = l.OperationType is "RESGATE_APLIC_FINANCEIRA",
    };

    /// <summary>No cartão o serviço põe a compra positiva; aqui a saída é sempre negativa.</summary>
    private LancamentoLido DoCartao(Lancamento l)
    {
        var lido = Ler(l, sinal: -1);
        if (l.OperationType == "PAGAMENTO_FATURA" && !lido.Descricao.Contains("PAGAMENTO", StringComparison.OrdinalIgnoreCase))
        {
            lido = lido with { Descricao = $"Pagamento da fatura {lido.Descricao}" };
        }

        if (l.CreditCardMetadata is { InstallmentNumber: > 0 and var parcela, TotalInstallments: > 1 and var total } cartao)
        {
            // A fatura escreve a parcela no nome e traz o dia da compra; sem esse dia, ele sai do dia da cobrança.
            lido = lido with
            {
                Data = cartao.PurchaseDate is { } compra ? Dia(compra) : lido.Data.AddMonths(1 - parcela),
                Descricao = lido.Descricao.Contains("Parcela ", StringComparison.OrdinalIgnoreCase) ? lido.Descricao : $"{lido.Descricao} (Parcela {parcela:00} de {total:00})",
            };
        }

        return lido with { Fatura = l.CreditCardMetadata?.BillId };
    }

    private LancamentoLido Ler(Lancamento l, int sinal)
    {
        var descricao = DocumentosNaDescricao.Tirar(string.IsNullOrWhiteSpace(l.Description) ? l.DescriptionRaw ?? string.Empty : l.Description);
        return new LancamentoLido(
            // O id do banco não muda se a conexão for refeita; o do serviço, sim.
            l.ProviderId is { Length: > 0 and < 200 } doBanco ? doBanco : l.Id,
            Dia(l.Date),
            Math.Round(l.AmountInAccountCurrency ?? l.Amount, 2) * sinal,
            descricao.Length == 0 ? "Sem descrição" : descricao[..Math.Min(descricao.Length, TamanhoDaDescricao)],
            l.UpdatedAt ?? l.CreatedAt ?? tempo.GetUtcNow())
        {
            Efetivado = l.Status != "PENDING",
        };
    }

    private AtivoNaB3 Ativo(Investimento i)
    {
        var bolsa = i.Type is "EQUITY" or "ETF";
        return new AtivoNaB3(
            i.Name ?? string.Empty,
            bolsa ? i.Code : null,
            bolsa ? ClasseDeInvestimento.RendaVariavel : ClasseDeInvestimento.RendaFixa,
            i.Quantity ?? 0m,
            // O bruto, como a B3 informa; o líquido já desconta o imposto.
            Math.Round(i.Amount ?? i.Balance ?? 0m, 2),
            bolsa ? null : i.Code,
            i.DueDate is { } vence ? Dia(vence) : null)
        {
            Emissao = i.IssueDate is { } emitido ? Dia(emitido) : null,
        };
    }

    /// <summary>Meia-noite em ponto é só a data; com hora, é um momento em UTC e o dia certo é o de Brasília.</summary>
    private DateOnly Dia(DateTimeOffset momento) => momento.UtcDateTime.TimeOfDay == TimeSpan.Zero
        ? DateOnly.FromDateTime(momento.UtcDateTime)
        : DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(momento, tempo.LocalTimeZone).DateTime);

    private sealed class RecusaDoPluggy(FalhaDoBanco motivo) : Exception
    {
        public FalhaDoBanco Motivo => motivo;
    }

    private sealed record Entrada(string ApiKey);

    private sealed record Pagina<T>(IReadOnlyList<T> Results, int TotalPages);

    private sealed record PaginaComCursor(IReadOnlyList<Lancamento> Results, string? Next);

    private sealed record Item(string? Status, DateTimeOffset? LastUpdatedAt, DateTimeOffset? ConsentExpiresAt);

    private sealed record Conta(string Id, string? Type, string? Subtype, decimal? Balance);

    private sealed record Bill(string Id, DateTimeOffset? DueDate, decimal? TotalAmount);

    private sealed record DadosDoCartao(int? InstallmentNumber, int? TotalInstallments, DateTimeOffset? PurchaseDate, string? BillId);

    private sealed record Lancamento(
        string Id, DateTimeOffset Date, decimal Amount, decimal? AmountInAccountCurrency, string? Description, string? DescriptionRaw, string? Status,
        string? OperationType, string? ProviderId, DateTimeOffset? CreatedAt, DateTimeOffset? UpdatedAt, DadosDoCartao? CreditCardMetadata);

    private sealed record Investimento(
        string? Name, string? Code, string? Type, string? Status, decimal? Quantity, decimal? Amount, decimal? Balance, DateTimeOffset? IssueDate, DateTimeOffset? DueDate);
}
