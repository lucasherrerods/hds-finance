import { describe, expect, it } from 'vitest'
import { lerValor, valorParaCampo } from './lerValor'

describe('lerValor', () => {
  it.each([
    ['1.500,50', 1500.5],
    ['1500,5', 1500.5],
    ['1.500', 1500],
    ['15.5', 15.5],
    ['R$ 12.000', 12000],
  ])('lê %s', (texto, valor) => expect(lerValor(texto)).toBe(valor))

  it.each(['', 'abc', '-5', '1,2,3'])('recusa "%s"', (texto) => expect(lerValor(texto)).toBeNaN())

  it('escreve o valor como se digita', () => {
    expect(valorParaCampo(1500.5)).toBe('1500,5')
    expect(valorParaCampo(null)).toBe('')
  })
})
