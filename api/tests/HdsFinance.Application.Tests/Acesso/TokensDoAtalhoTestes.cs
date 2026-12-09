using FluentAssertions;
using HdsFinance.Application.Acesso;
using Microsoft.Extensions.Time.Testing;

namespace HdsFinance.Application.Tests.Acesso;

internal sealed class RepositorioDeTokensFalso : IRepositorioDeTokens
{
    public List<(int Id, string Nome, string Resumo, DateTimeOffset CriadoEm, DateTimeOffset? UsadoEm)> Tokens { get; } = [];

    public Task<int> CriarAsync(string nome, string resumo, DateTimeOffset em, CancellationToken cancelamento = default)
    {
        var id = Tokens.Count + 1;
        Tokens.Add((id, nome, resumo, em, null));
        return Task.FromResult(id);
    }

    public Task<IReadOnlyList<TokenDoAtalho>> ListarAsync(CancellationToken cancelamento = default) =>
        Task.FromResult<IReadOnlyList<TokenDoAtalho>>(Tokens.Select(t => new TokenDoAtalho(t.Id, t.Nome, t.CriadoEm, t.UsadoEm)).ToList());

    public Task<bool> RevogarAsync(int id, CancellationToken cancelamento = default) =>
        Task.FromResult(Tokens.RemoveAll(t => t.Id == id) > 0);

    public static readonly Guid Dono = Guid.Parse("11111111-1111-1111-1111-111111111111");

    public Task<Guid?> UsarAsync(string resumo, DateTimeOffset em, CancellationToken cancelamento = default)
    {
        var indice = Tokens.FindIndex(t => t.Resumo == resumo);
        if (indice < 0)
        {
            return Task.FromResult<Guid?>(null);
        }

        Tokens[indice] = Tokens[indice] with { UsadoEm = em };
        return Task.FromResult<Guid?>(Dono);
    }
}

public class TokensDoAtalhoTestes
{
    private readonly RepositorioDeTokensFalso _repositorio = new();
    private readonly FakeTimeProvider _tempo = new(new DateTimeOffset(2026, 10, 5, 15, 0, 0, TimeSpan.Zero));

    private TokensDoAtalho Tokens() => new(_repositorio, _tempo);

    [Fact]
    public async Task O_token_criado_vale_e_so_o_resumo_fica_guardado()
    {
        var criado = (await Tokens().CriarAsync("iPhone"))!;

        criado.Token.Should().StartWith("hds_").And.HaveLength(47);
        _repositorio.Tokens.Single().Resumo.Should().NotContain(criado.Token);
        (await Tokens().DonoAsync(criado.Token)).Should().Be(RepositorioDeTokensFalso.Dono);
        _repositorio.Tokens.Single().UsadoEm.Should().Be(_tempo.GetUtcNow());
    }

    [Fact]
    public async Task Token_revogado_ou_desconhecido_nao_vale()
    {
        var criado = (await Tokens().CriarAsync("iPhone"))!;
        await Tokens().RevogarAsync(criado.Dados.Id);

        (await Tokens().DonoAsync(criado.Token)).Should().BeNull();
        (await Tokens().DonoAsync("hds_qualquer")).Should().BeNull();
        (await Tokens().DonoAsync(string.Empty)).Should().BeNull();
    }

    [Fact]
    public async Task Nome_vazio_vira_um_padrao_e_longo_e_cortado()
    {
        (await Tokens().CriarAsync(" "))!.Dados.Nome.Should().Be("Atalho");
        _repositorio.Tokens.Clear();
        (await Tokens().CriarAsync(new string('a', 100)))!.Dados.Nome.Should().HaveLength(40);
    }

    [Fact]
    public async Task So_existe_um_token_por_vez()
    {
        var primeiro = (await Tokens().CriarAsync("iPhone"))!;

        (await Tokens().CriarAsync("Outro")).Should().BeNull();
        _repositorio.Tokens.Should().ContainSingle();

        await Tokens().RevogarAsync(primeiro.Dados.Id);
        (await Tokens().CriarAsync("Outro")).Should().NotBeNull();
    }
}
