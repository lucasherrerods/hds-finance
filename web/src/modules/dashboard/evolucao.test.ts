import { describe, expect, it } from 'vitest'
import type { ResumoMensal } from '../import'
import { gruposDoPeriodo, gruposPorMes, percentualGuardado, seriesDoPeriodo, variacaoDosGrupos } from './evolucao'

function mes(numero: number, entradas: number, saidas: number, gastos: [string, string, number][] = []): ResumoMensal {
  return {
    ano: 2026,
    mes: numero,
    entradas,
    saidas,
    resultado: entradas - saidas,
    investimentosETransferencias: 0,
    saldoInicial: null,
    saldoFinal: null,
    gastosPorCategoria: gastos.map(([categoria, grupo, valor]) => ({ categoria, grupo, valor })),
    investimentos: { aplicado: 0, resgatado: 0, aplicadoAcumulado: 0 },
  }
}

describe('seriesDoPeriodo', () => {
  it('separa entradas e saídas, mês a mês', () => {
    expect(seriesDoPeriodo([mes(9, 5000, 3000), mes(10, 6000, 4500)])).toEqual({
      entradas: [5000, 6000],
      saidas: [3000, 4500],
    })
  })
})

describe('percentualGuardado', () => {
  it('é quanto das entradas sobrou, arredondado', () => {
    expect(percentualGuardado(10000, 7333)).toBe(27)
  })

  it('sem entradas, não há percentual', () => {
    expect(percentualGuardado(0, 500)).toBeNull()
  })
})

describe('gruposDoPeriodo', () => {
  it('soma cada grupo no período, do maior para o menor', () => {
    const grupos = gruposDoPeriodo([
      mes(9, 0, 0, [['Supermercado', 'Alimentação', 300], ['Uber', 'Transporte', 100]]),
      mes(10, 0, 0, [['Restaurantes', 'Alimentação', 200], ['Uber', 'Transporte', 500]]),
    ])

    expect(grupos).toEqual([
      { grupo: 'Transporte', valor: 600 },
      { grupo: 'Alimentação', valor: 500 },
    ])
  })
})

describe('variacaoDosGrupos', () => {
  it('compara a média da primeira metade do período com a da segunda, das maiores mudanças para as menores', () => {
    const variacoes = variacaoDosGrupos([
      mes(7, 0, 0, [['Uber', 'Transporte', 100], ['Mercado', 'Alimentação', 500]]),
      mes(8, 0, 0, [['Uber', 'Transporte', 100], ['Mercado', 'Alimentação', 500]]),
      mes(9, 0, 0, [['Uber', 'Transporte', 300], ['Mercado', 'Alimentação', 450]]),
      mes(10, 0, 0, [['Uber', 'Transporte', 300], ['Mercado', 'Alimentação', 450]]),
    ])

    expect(variacoes).toEqual([
      { grupo: 'Transporte', antes: 100, depois: 300, diferenca: 200 },
      { grupo: 'Alimentação', antes: 500, depois: 450, diferenca: -50 },
    ])
  })

  it('com menos de dois meses, não há o que comparar', () => {
    expect(variacaoDosGrupos([mes(10, 0, 0, [['Uber', 'Transporte', 100]])])).toEqual([])
  })
})

describe('gruposPorMes', () => {
  it('separa os cinco maiores do período, junta o resto e zera o grupo que faltou no mês', () => {
    const { grupos, meses } = gruposPorMes([
      mes(9, 0, 0, [['a', 'A', 600], ['b', 'B', 500], ['c', 'C', 400], ['d', 'D', 300], ['e', 'E', 200], ['f', 'F', 100], ['g', 'G', 50.5]]),
      mes(10, 0, 0, [['a', 'A', 10]]),
    ])

    expect(grupos).toEqual(['A', 'B', 'C', 'D', 'E', 'Demais'])
    expect(meses[0].valores).toEqual({ A: 600, B: 500, C: 400, D: 300, E: 200, Demais: 150.5 })
    expect(meses[1].valores).toEqual({ A: 10, B: 0, C: 0, D: 0, E: 0, Demais: 0 })
  })

  it('com poucos grupos, não inventa "Demais"', () => {
    expect(gruposPorMes([mes(9, 0, 0, [['a', 'A', 1]])]).grupos).toEqual(['A'])
  })
})
