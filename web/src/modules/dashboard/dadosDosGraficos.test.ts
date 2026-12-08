import { describe, expect, it } from 'vitest'
import type { ResumoMensal } from '../import'
import { dadosDeEntradasESaidas, melhorEPiorMes } from './dadosDosGraficos'

function mes(ano: number, numero: number, parcial: Partial<ResumoMensal> = {}): ResumoMensal {
  return {
    ano,
    mes: numero,
    entradas: 100,
    saidas: 40,
    resultado: 60,
    investimentosETransferencias: 0,
    saldoInicial: 0,
    saldoFinal: 60,
    gastosPorCategoria: [],
    investimentos: { aplicado: 0, resgatado: 0, aplicadoAcumulado: 0 },
    ...parcial,
  }
}

describe('dadosDeEntradasESaidas', () => {
  it('rotula cada mês de forma curta e mantém os valores da api', () => {
    expect(dadosDeEntradasESaidas([mes(2026, 10, { entradas: 3500, saidas: 123.45 })])).toEqual([
      { rotulo: 'out/26', entradas: 3500, saidas: 123.45 },
    ])
  })

  it('mostra só os últimos 12 meses', () => {
    const meses = Array.from({ length: 14 }, (_, i) => mes(2025 + Math.floor(i / 12), (i % 12) + 1))

    const dados = dadosDeEntradasESaidas(meses)

    expect(dados).toHaveLength(12)
    expect(dados[0].rotulo).toBe('mar/25')
    expect(dados[11].rotulo).toBe('fev/26')
  })
})


describe('média das saídas', () => {
  it('é a média móvel de 3 meses, só a partir do terceiro mês', () => {
    const dados = dadosDeEntradasESaidas([mes(2026, 1, { saidas: 30 }), mes(2026, 2, { saidas: 60 }), mes(2026, 3, { saidas: 90 }), mes(2026, 4, { saidas: 120 })])

    expect(dados.map((d) => d.mediaDasSaidas)).toEqual([undefined, undefined, 60, 90])
  })

  it('usa os meses de antes do recorte para a média do primeiro mês visível', () => {
    const meses = Array.from({ length: 14 }, (_, i) => mes(2025 + Math.floor(i / 12), (i % 12) + 1, { saidas: 30 }))

    expect(dadosDeEntradasESaidas(meses)[0].mediaDasSaidas).toBe(30)
  })
})

describe('melhorEPiorMes', () => {
  it('acha o mês que mais sobrou e o que menos sobrou', () => {
    const meses = [mes(2026, 1, { resultado: 100 }), mes(2026, 2, { resultado: -50 }), mes(2026, 3, { resultado: 300 })]

    expect(melhorEPiorMes(meses)).toEqual({ melhor: '2026-3', pior: '2026-2' })
  })

  it('não destaca nada com menos de 3 meses ou tudo igual', () => {
    expect(melhorEPiorMes([mes(2026, 1), mes(2026, 2)])).toEqual({})
    expect(melhorEPiorMes([mes(2026, 1), mes(2026, 2), mes(2026, 3)])).toEqual({})
  })
})
