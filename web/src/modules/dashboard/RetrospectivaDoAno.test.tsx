import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Retrospectiva } from '../import'
import { RetrospectivaDoAno } from './RetrospectivaDoAno'

const ano: Retrospectiva = {
  ano: 2026,
  meses: 3,
  entradas: 15000,
  saidas: 6000,
  sobra: 9000,
  percentualGuardado: 60,
  investido: 0,
  mesMaisCaro: { ano: 2026, mes: 2, valor: 3000 },
  mesMaisEconomico: { ano: 2026, mes: 1, valor: 1000 },
  categorias: [{ categoria: 'Supermercado', valor: 4000 }],
  maiorGasto: { data: '2026-01-20', descricao: 'Loja Exemplo', categoria: 'Compras', valor: -900 } as Retrospectiva['maiorGasto'],
  lugarMaisFrequente: { descricao: 'PADARIA EXEMPLO', vezes: 3, total: 63 },
  diaDaSemana: 2,
}

describe('RetrospectivaDoAno', () => {
  it('mostra o que sobrou, o percentual e os destaques do ano', () => {
    render(<RetrospectivaDoAno retrospectiva={ano} />)

    expect(screen.getByText('Em 2026, sobrou')).toBeTruthy()
    expect(screen.getByRole('group', { name: /ficaram com você: 60%/ })).toBeTruthy()
    expect(screen.getByText('terça-feira')).toBeTruthy()
    expect(screen.getByText('Loja Exemplo')).toBeTruthy()
    expect(screen.getByText(/3 vezes/)).toBeTruthy()
  })

  it('não mostra investimentos quando nada foi investido', () => {
    render(<RetrospectivaDoAno retrospectiva={ano} />)
    expect(screen.queryByText('Foi para investimentos')).toBeNull()
  })
})
