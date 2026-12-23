using UglyToad.PdfPig.Content;
using UglyToad.PdfPig.Fonts.Standard14Fonts;
using UglyToad.PdfPig.Writer;

namespace HdsFinance.Infrastructure.Tests.Extratos;

/// <summary>
/// Um PDF inventado com o desenho do extrato da conta do Itaú: lançamentos futuros antes, saldo do dia numa linha só,
/// texto que quebra em duas linhas nas duas colunas e a posição consolidada no fim. Sem acentos, que a fonte padrão não escreve.
/// </summary>
internal static class ExtratoItauFicticio
{
    public static byte[] Montar()
    {
        var pdf = new PdfDocumentBuilder();
        var fonte = pdf.AddStandard14Font(Standard14Font.Helvetica);

        var primeira = pdf.AddPage(PageSize.A4);
        Escrever(primeira, 800, (380, "FULANO DE TAL"));
        Escrever(primeira, 760, (50, "Saldo em conta"));
        Escrever(primeira, 745, (50, "R$ 9.999,99"));
        Escrever(primeira, 700, (50, "Extrato conta corrente"));
        Escrever(primeira, 680, (50, "Periodo de visualizacao: 01/12/2026 ate 22/12/2026"), (380, "Emitido em: 22/12/2026 22:09:26"));
        Escrever(primeira, 650, (50, "Lancamentos futuros"));
        Escrever(primeira, 630, (50, "Saidas futuras"));
        Cabecalho(primeira, 610);
        Escrever(primeira, 590, (50, "11/01/2027"), (100, "SAIDA"), (230, "SEGURO CARTAO"), (390, "-9,90"));
        Escrever(primeira, 550, (50, "Lancamentos"));
        Cabecalho(primeira, 530);
        Escrever(primeira, 510, (50, "18/12/2026"), (470, "1.123,48"));
        Escrever(primeira, 490, (50, "18/12/2026"), (100, "ENTRADA"), (230, "PAGTO ADIANTAMENTO"), (390, "903,60"));
        Escrever(primeira, 478, (230, "SALARIAL"));
        Escrever(primeira, 460, (50, "15/12/2026"), (470, "219,88"));
        Escrever(primeira, 440, (50, "15/12/2026"), (100, "PAGAMENTO DE PIX QR"), (230, "UBER DO BRASIL"), (390, "-38,99"));
        Escrever(primeira, 428, (100, "CODE"), (230, "TECNOLOGIA LTDA."));
        Escrever(primeira, 410, (50, "15/12/2026"), (100, "PIX ENVIADO"), (230, "CICLANO EXEMPLO"), (385, "-1.089,81"));

        var segunda = pdf.AddPage(PageSize.A4);
        Cabecalho(segunda, 800);
        Escrever(segunda, 780, (50, "02/12/2026"), (100, "PAGAMENTO DE TARIFA"), (230, "TAR PACOTE NOV/26"), (390, "-16,10"));
        Escrever(segunda, 760, (50, "01/12/2026"), (100, "ENTRADA"), (230, "PAGTO SALARIOS"), (385, "1.104,53"));
        Escrever(segunda, 740, (50, "01/12/2026"), (100, "RENDIMENTOS"), (230, "REND PAGO APLIC AUT"), (395, "0,01"));
        Escrever(segunda, 728, (230, "MAIS"));
        Escrever(segunda, 710, (50, "30/11/2026"), (470, "260,24"));
        Escrever(segunda, 670, (50, "Posicao consolidada"));
        Escrever(segunda, 650, (50, "saldo total disponivel"), (450, "R$ 9.999,99"));
        return pdf.Build();

        void Cabecalho(PdfPageBuilder pagina, double y) =>
            Escrever(pagina, y, (50, "Data"), (100, "Lancamentos"), (230, "Descricao"), (380, "Valor(R$)"), (470, "Saldo"), (495, "(R$)"));

        void Escrever(PdfPageBuilder pagina, double y, params (double X, string Texto)[] partes) => FaturaFicticia.EscreverEm(pagina, fonte, y, partes);
    }
}
