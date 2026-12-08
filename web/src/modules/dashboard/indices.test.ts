import { describe, expect, it } from 'vitest'
import { cdiAcimaDaInflacao, itensDosIndices, type Indices } from './indices'

const indices: Indices = {
  cdi: { ano: 2026, mes: 11, percentual: 1.05 },
  cdi12Meses: 14.2,
  ipca: { ano: 2026, mes: 10, percentual: 0.4 },
  ipca12Meses: 4.5,
  selicMeta: 15,
  rendimentoEstimado: 105,
}

describe('índices', () => {
  it('mostra CDI do mês e de 12 meses, inflação de 12 meses e a Selic', () => {
    expect(itensDosIndices(indices).map((i) => `${i.rotulo}: ${i.valor}`)).toEqual([
      'CDI no mês: 1,05%',
      'CDI em 12 meses: 14,20%',
      'Inflação em 12 meses: 4,50%',
      'Selic: 15,00%',
    ])
  })

  it('sem o acumulado do IPCA, mostra o do mês; sem nada, não mostra item', () => {
    expect(itensDosIndices({ ...indices, ipca12Meses: null }).map((i) => i.rotulo)).toContain('IPCA no mês')
    expect(itensDosIndices({ cdi: null, cdi12Meses: null, ipca: null, ipca12Meses: null, selicMeta: null, rendimentoEstimado: null })).toEqual([])
  })

  it('calcula o juro real do CDI sobre a inflação', () => {
    // 1,142 / 1,045 - 1 = 9,28%.
    expect(cdiAcimaDaInflacao(indices)).toBe(9.28)
    expect(cdiAcimaDaInflacao({ ...indices, ipca12Meses: null })).toBeNull()
  })
})
