import { describe, expect, it } from 'vitest'
import { mosaico, partesDoMes } from './mosaico'

describe('mosaico', () => {
  it('cada bloco tem a área do peso dele, e juntos cobrem o quadro', () => {
    const blocos = mosaico([50, 25, 15, 10], 1.5)

    expect(blocos.map((b) => Math.round((b.largura * b.altura) / 100))).toEqual([50, 25, 15, 10])
    for (const b of blocos) {
      expect(b.x + b.largura).toBeLessThanOrEqual(100.001)
      expect(b.y + b.altura).toBeLessThanOrEqual(100.001)
    }
  })

  it('sem gasto, não há blocos', () => expect(mosaico([], 1.5)).toEqual([]))
})

describe('partesDoMes', () => {
  const grupo = (nome: string, total: number) => ({ grupo: nome, total, categorias: [] })

  it('os cinco maiores ficam à vista e o resto vira "Demais"', () => {
    const partes = partesDoMes([grupo('A', 40), grupo('B', 20), grupo('C', 15), grupo('D', 10), grupo('E', 8), grupo('F', 5), grupo('G', 2)])

    expect(partes.map((p) => [p.rotulo, p.valor, p.percentual])).toEqual([
      ['A', 40, 40], ['B', 20, 20], ['C', 15, 15], ['D', 10, 10], ['E', 8, 8], ['Demais', 7, 7],
    ])
  })

  it('deixa de fora o grupo que só teve estorno', () => {
    expect(partesDoMes([grupo('A', 10), grupo('B', -3)]).map((p) => p.rotulo)).toEqual(['A'])
  })
})
