import { describe, expect, it } from 'vitest'
import { partesDasSaidas } from './saidasPorMeio'

describe('partesDasSaidas', () => {
  it('lista só os meios com valor, na ordem conta, cartão, a confirmar', () => {
    expect(partesDasSaidas({ naConta: 200, noCartao: 160, aConfirmar: 0 })).toEqual([
      { rotulo: 'direto na conta', valor: 200 },
      { rotulo: 'em compras no cartão', valor: 160 },
    ])
  })

  it('não divide quando tudo saiu da conta', () => {
    expect(partesDasSaidas({ naConta: 300, noCartao: 0, aConfirmar: 0 })).toEqual([])
  })

  it('não divide sem o campo, como numa resposta antiga', () => {
    expect(partesDasSaidas(undefined)).toEqual([])
  })

  it('mantém o cartão negativo quando os estornos passam das compras', () => {
    expect(partesDasSaidas({ naConta: 100, noCartao: -20, aConfirmar: 5 })).toEqual([
      { rotulo: 'direto na conta', valor: 100 },
      { rotulo: 'em compras no cartão', valor: -20 },
      { rotulo: 'a confirmar', valor: 5 },
    ])
  })
})
