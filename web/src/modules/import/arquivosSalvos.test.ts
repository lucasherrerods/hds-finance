import { describe, expect, it } from 'vitest'
import { PRAZO_EM_DIAS, salvoAte, valeAinda } from './arquivosSalvos'

describe('arquivosSalvos', () => {
  const salvoEm = new Date('2026-11-30T10:00:00Z').getTime()

  it('guarda por sete dias', () => {
    expect(PRAZO_EM_DIAS).toBe(7)
    expect(salvoAte(salvoEm)).toEqual(new Date('2026-12-07T10:00:00Z'))
  })

  it('vale até o fim do prazo e expira depois', () => {
    expect(valeAinda(salvoEm, new Date('2026-12-07T09:59:00Z'))).toBe(true)
    expect(valeAinda(salvoEm, new Date('2026-12-07T10:00:01Z'))).toBe(false)
  })
})
