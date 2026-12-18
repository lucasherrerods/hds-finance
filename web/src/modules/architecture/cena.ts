import type { Camada } from './pecas'

/** Altura de cada andar: quem chama em cima, os adaptadores embaixo, o centro no meio. */
export const alturaDoAndar: Record<Camada, number> = { entrada: 330, nucleo: 110, porta: -110, adaptador: -330 }

/** Os pontos de um anel, começando no alto e girando no sentido do relógio. Uma peça só fica no centro. */
export function posicoesNoAnel(quantas: number, raio: number): { x: number; y: number }[] {
  if (quantas === 1) return [{ x: 0, y: 0 }]
  return Array.from({ length: quantas }, (_, i) => {
    const angulo = (i / quantas) * 2 * Math.PI - Math.PI / 2
    return { x: Math.round(Math.cos(angulo) * raio * 100) / 100, y: Math.round(Math.sin(angulo) * raio * 100) / 100 }
  })
}

/** A inclinação fica entre quase de frente e quase de cima, para os andares nunca virarem uma linha. */
export const inclinacaoLimitada = (graus: number) => Math.min(Math.max(graus, 25), 75)
