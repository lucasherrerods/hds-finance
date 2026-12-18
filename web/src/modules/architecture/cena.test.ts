import { describe, expect, it } from 'vitest'
import { inclinacaoLimitada, posicoesNoAnel } from './cena'

describe('posicoesNoAnel', () => {
  it('uma peça fica no centro', () => {
    expect(posicoesNoAnel(1, 100)).toEqual([{ x: 0, y: 0 }])
  })

  it('quatro peças ficam em cruz, começando no alto', () => {
    expect(posicoesNoAnel(4, 100)).toEqual([
      { x: 0, y: -100 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
      { x: -100, y: 0 },
    ])
  })
})

describe('inclinacaoLimitada', () => {
  it('não deixa a cena ficar de lado nem de cima', () => {
    expect([inclinacaoLimitada(0), inclinacaoLimitada(50), inclinacaoLimitada(90)]).toEqual([25, 50, 75])
  })
})
