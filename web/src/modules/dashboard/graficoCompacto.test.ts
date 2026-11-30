import { describe, expect, it } from 'vitest'
import { MESES_NO_CELULAR, mesesParaATela } from './graficoCompacto'

describe('mesesParaATela', () => {
  const meses = Array.from({ length: 12 }, (_, i) => i + 1)

  it('no celular mostra só os meses mais recentes', () => {
    expect(mesesParaATela(meses, true)).toEqual(meses.slice(-MESES_NO_CELULAR))
  })

  it('na tela grande mostra todos', () => {
    expect(mesesParaATela(meses, false)).toEqual(meses)
  })
})
