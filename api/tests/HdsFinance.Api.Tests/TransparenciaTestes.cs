using System.Text.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc.Testing;

namespace HdsFinance.Api.Tests;

public class TransparenciaTestes(WebApplicationFactory<Program> fabrica) : IClassFixture<WebApplicationFactory<Program>>
{
    [Fact]
    public async Task Conta_o_extrato_lido_na_demo_sem_devolver_nada_dele()
    {
        var cliente = fabrica.CreateClient();
        var arquivo = new ByteArrayContent(File.ReadAllBytes(Path.Combine(AppContext.BaseDirectory, "samples", "inter-extrato.ofx")));
        await cliente.PostAsync("/demonstracao/resumo", new MultipartFormDataContent { { arquivo, "arquivo", "extrato.ofx" } });

        var texto = await cliente.GetStringAsync("/transparencia");

        using var json = JsonDocument.Parse(texto);
        json.RootElement.GetProperty("extratosLidosNaDemo").GetInt64().Should().BeGreaterThanOrEqualTo(1);
        json.RootElement.EnumerateObject().Select(p => p.Name).Should()
            .BeEquivalentTo("desde", "extratosLidosNaDemo", "extratosRecusadosNaDemo", "tempoMedioDaLeituraEmMs");
    }

    [Fact]
    public async Task Conta_o_arquivo_recusado()
    {
        var cliente = fabrica.CreateClient();
        var arquivo = new ByteArrayContent("isto nao e um extrato"u8.ToArray());
        await cliente.PostAsync("/demonstracao/resumo", new MultipartFormDataContent { { arquivo, "arquivo", "extrato.ofx" } });

        using var json = JsonDocument.Parse(await cliente.GetStringAsync("/transparencia"));
        json.RootElement.GetProperty("extratosRecusadosNaDemo").GetInt64().Should().BeGreaterThanOrEqualTo(1);
    }
}
