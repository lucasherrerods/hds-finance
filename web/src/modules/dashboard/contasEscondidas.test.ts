import { afterEach, describe, expect, it } from 'vitest'
import { lerContasEscondidas, salvarContasEscondidas } from './contasEscondidas'

describe('contasEscondidas', () => {
  afterEach(() => localStorage.clear())

  it('guarda e lê os bancos escondidos', () => {
    salvarContasEscondidas(['Itau'])

    expect(lerContasEscondidas()).toEqual(['Itau'])
  })

  it('ignora o que não é uma lista de nomes', () => {
    localStorage.setItem('hds-finance:contas-escondidas', '{quebrado')
    expect(lerContasEscondidas()).toEqual([])

    localStorage.setItem('hds-finance:contas-escondidas', '[1,"Itau"]')
    expect(lerContasEscondidas()).toEqual(['Itau'])
  })
})
