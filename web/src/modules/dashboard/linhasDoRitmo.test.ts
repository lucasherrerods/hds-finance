import { describe, expect, it } from 'vitest'
import { linhasDoRitmo } from './linhasDoRitmo'

describe('linhasDoRitmo', () => {
  it('põe os dois meses na mesma escala e marca onde o mês atual parou', () => {
    const linhas = linhasDoRitmo([
      { dia: 1, acumuladoAtual: 0, acumuladoAnterior: 50 },
      { dia: 2, acumuladoAtual: 100, acumuladoAnterior: 100 },
      { dia: 3, acumuladoAtual: null, acumuladoAnterior: 200 },
    ])

    expect(linhas).toEqual({ atual: '0,100 50,50', anterior: '0,75 50,50 100,0', fim: { x: 50, y: 50 } })
  })

  it('sem gasto ou com um dia só, não há linha', () => {
    expect(linhasDoRitmo([])).toBeNull()
    expect(linhasDoRitmo([{ dia: 1, acumuladoAtual: 10, acumuladoAnterior: null }])).toBeNull()
    expect(linhasDoRitmo([{ dia: 1, acumuladoAtual: 0, acumuladoAnterior: 0 }, { dia: 2, acumuladoAtual: 0, acumuladoAnterior: 0 }])).toBeNull()
  })
})
