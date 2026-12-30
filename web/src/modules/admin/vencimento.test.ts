import { describe, expect, it } from 'vitest'
import { textoDoVencimentoDaConta } from './vencimento'

// Terça-feira.
const hoje = new Date(2026, 11, 22)

describe('textoDoVencimentoDaConta', () => {
  it.each([
    [22, 'Vence hoje', true],
    [23, 'Vence amanhã', true],
    [25, 'Vence sexta', true],
    [28, 'Vence segunda', true],
    [29, 'Dia 29', false],
    [5, 'Dia 5', false],
  ])('dia %i: %s', (dia, texto, perto) => {
    expect(textoDoVencimentoDaConta(dia, hoje)).toEqual({ texto, perto })
  })

  it('o dia 31 cai no último dia do mês curto', () => {
    expect(textoDoVencimentoDaConta(31, new Date(2026, 10, 30)).texto).toBe('Vence hoje')
  })
})
