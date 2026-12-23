import type { PontoDoRitmo } from '../import'

export type LinhasDoRitmo = { atual: string; anterior: string; fim: { x: number; y: number } }

/** As duas linhas do gráfico do topo, em pontos de um quadro de 100 por 100. Sem dois dias com valor não há linha. */
export function linhasDoRitmo(ritmo: PontoDoRitmo[]): LinhasDoRitmo | null {
  const dias = ritmo.map((p) => p.dia)
  const [primeiro, ultimo] = [Math.min(...dias), Math.max(...dias)]
  const maximo = Math.max(...ritmo.flatMap((p) => [p.acumuladoAtual ?? 0, p.acumuladoAnterior ?? 0]))
  if (ritmo.length < 2 || maximo <= 0) return null

  const pontos = (valorDo: (p: PontoDoRitmo) => number | null) =>
    ritmo.flatMap((p) => {
      const valor = valorDo(p)
      return valor === null ? [] : [{ x: ((p.dia - primeiro) / (ultimo - primeiro)) * 100, y: 100 - (valor / maximo) * 100 }]
    })
  const texto = (lista: { x: number; y: number }[]) => lista.map(({ x, y }) => `${x},${y}`).join(' ')

  const atual = pontos((p) => p.acumuladoAtual)
  if (atual.length < 2) return null
  return { atual: texto(atual), anterior: texto(pontos((p) => p.acumuladoAnterior)), fim: atual.at(-1)! }
}
