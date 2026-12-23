using System.Text;

namespace HdsFinance.Infrastructure.Extratos;

/// <summary>Separa os campos respeitando aspas, inclusive quando o campo entre aspas quebra a linha.</summary>
internal static class LinhaDeCsv
{
    public static List<string> Separar(string linha, char separador = ',') => Registros(linha, separador)[0].Campos;

    /// <summary>Cada registro vem com a linha do arquivo em que começa, para o erro apontar o lugar certo.</summary>
    public static List<(int Linha, List<string> Campos)> Registros(string texto, char separador)
    {
        var registros = new List<(int, List<string>)>();
        var campos = new List<string>();
        var atual = new StringBuilder();
        var entreAspas = false;
        var linha = 1;
        var inicio = 1;
        for (var i = 0; i < texto.Length; i++)
        {
            var simbolo = texto[i];
            if (simbolo == '"' && entreAspas && i + 1 < texto.Length && texto[i + 1] == '"')
            {
                atual.Append('"');
                i++;
            }
            else if (simbolo == '"')
            {
                entreAspas = !entreAspas;
            }
            else if (simbolo == separador && !entreAspas)
            {
                campos.Add(atual.ToString());
                atual.Clear();
            }
            else if (simbolo == '\n' && !entreAspas)
            {
                Fechar();
                linha++;
                inicio = linha;
            }
            else if (simbolo != '\r')
            {
                if (simbolo == '\n')
                {
                    linha++;
                }

                atual.Append(simbolo);
            }
        }

        Fechar();
        return registros;

        void Fechar()
        {
            campos.Add(atual.ToString());
            atual.Clear();
            registros.Add((inicio, campos));
            campos = [];
        }
    }
}
