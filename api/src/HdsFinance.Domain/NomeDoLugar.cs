using System.Text.RegularExpressions;

namespace HdsFinance.Domain;

/// <summary>
/// O nome do estabelecimento dentro da descrição, para "Padaria X 01" e "PAG*Padaria X 02" serem o mesmo lugar.
/// Só tira o que é do banco ou da maquininha: na dúvida, a descrição fica inteira e nada se mistura.
/// </summary>
public static partial class NomeDoLugar
{
    private const int MenorNome = 4;

    private static readonly string[] Transferencias = ["PIX", "TED", "DOC", "TRANSFERENCIA", "TRANSF"];

    // "SA" e "ME" ficam de fora: Sá é sobrenome, e na dúvida o nome é de uma pessoa.
    private static readonly string[] MarcasDeEmpresa = ["LTDA", "EPP", "EIRELI", "CNPJ", "COMERCIO", "SERVICOS", "PAGAMENTOS"];

    [GeneratedRegex(@"^(COMPRA (NO|NA|COM|DE|EM) (DEBITO|CREDITO|CARTAO|ESTABELECIMENTO)|COMPRA CARTAO|COMPRA(?! (NO|NA|COM|DE|EM) )|DEBITO|PAGAMENTO EFETUADO|PAGSEGURO|PAG|PG|MP|EC|SUMUP|TON|STONE|CIELO|GETNET|ZOOP|DL|EBN|HTM)\s+")]
    private static partial Regex Comeco();

    [GeneratedRegex(@"\s+(PARCELA \d+ DE \d+|(LOJA|FILIAL|LJ|UNIDADE) \d+|\d+|BRA|BR|SAO PAULO|RIO DE JANEIRO|BELO HORIZONTE|CURITIBA|PORTO ALEGRE|BRASILIA|SALVADOR|FORTALEZA|RECIFE|OSASCO|BARUERI|CAMPINAS|GUARULHOS)$")]
    private static partial Regex Fim();

    public static string De(string descricao)
    {
        var inteira = TextoNormalizado.ParaComparar(descricao);
        if (EhTransferencia(inteira))
        {
            return inteira;
        }

        var nome = Repetir(Fim(), Repetir(Comeco(), inteira));
        return nome.Count(char.IsLetter) >= MenorNome ? nome : inteira;
    }

    /// <summary>O nome é de alguém, não de um lugar: não diz o motivo do gasto e não deve ir para a IA.</summary>
    public static bool PareceTransferenciaParaPessoa(string descricao) =>
        EhTransferencia(TextoNormalizado.ParaComparar(descricao)) && !TextoNormalizado.ContemAlgum(descricao, MarcasDeEmpresa);

    private static bool EhTransferencia(string normalizada) => TextoNormalizado.ContemAlgum(normalizada, Transferencias);

    private static string Repetir(Regex regra, string texto)
    {
        for (var limpo = regra.Replace(texto, string.Empty); limpo != texto; limpo = regra.Replace(texto, string.Empty))
        {
            texto = limpo;
        }

        return texto;
    }
}
