import type { GrupoDoMes } from './gruposDoMes'

export type Bloco = { x: number; y: number; largura: number; altura: number }

/** Divide um quadro (em %) em blocos com a área de cada valor. `proporcao` é a largura do quadro sobre a altura. */
export function mosaico(valores: number[], proporcao: number, quadro: Bloco = { x: 0, y: 0, largura: 100, altura: 100 }): Bloco[] {
  if (valores.length === 0) return []
  if (valores.length === 1) return [quadro]

  const total = valores.reduce((s, v) => s + v, 0)
  // Corta onde as duas metades ficam mais perto do mesmo peso, sempre no lado mais comprido.
  let corte = 1
  let antes = valores[0]
  while (corte < valores.length - 1 && Math.abs(total / 2 - (antes + valores[corte])) < Math.abs(total / 2 - antes)) antes += valores[corte++]
  const fracao = antes / total

  const deitado = quadro.largura * proporcao >= quadro.altura
  const [primeiro, segundo]: Bloco[] = deitado
    ? [
        { ...quadro, largura: quadro.largura * fracao },
        { ...quadro, x: quadro.x + quadro.largura * fracao, largura: quadro.largura * (1 - fracao) },
      ]
    : [
        { ...quadro, altura: quadro.altura * fracao },
        { ...quadro, y: quadro.y + quadro.altura * fracao, altura: quadro.altura * (1 - fracao) },
      ]
  return [...mosaico(valores.slice(0, corte), proporcao, primeiro), ...mosaico(valores.slice(corte), proporcao, segundo)]
}

const GRUPOS_A_VISTA = 5

export type ParteDoMes = { rotulo: string; valor: number; percentual: number }

/** Os maiores grupos do mês, com o resto somado: uma cor para cada um, sem repetir. */
export function partesDoMes(grupos: GrupoDoMes[]): ParteDoMes[] {
  const positivos = grupos.filter((g) => g.total > 0)
  const total = positivos.reduce((s, g) => s + g.total, 0)
  const resto = positivos.slice(GRUPOS_A_VISTA).reduce((s, g) => s + g.total, 0)
  const partes = positivos.slice(0, GRUPOS_A_VISTA).map((g) => ({ rotulo: g.grupo, valor: g.total }))
  if (resto > 0) partes.push({ rotulo: 'Demais', valor: resto })
  return partes.map((p) => ({ ...p, percentual: Math.round((p.valor / total) * 100) }))
}
