import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Painel } from '../import'
import { ListaDeTransacoes } from './ListaDeTransacoes'
import { PainelDoMes } from './PainelDoMes'

vi.mock('./RitmoDeGastos', () => ({ RitmoDeGastos: () => null }))

beforeEach(() =>
  vi.stubGlobal('matchMedia', (consulta: string) => ({ matches: consulta.includes('max-width'), addEventListener: vi.fn(), removeEventListener: vi.fn() })),
)
afterEach(() => vi.unstubAllGlobals())

const gasto = (dia: string, descricao: string, valor = -10) => ({ data: `2026-10-${dia}`, descricao, categoria: 'Supermercado', valor })
const totais = { entradas: 0, saidas: 60, resultado: -60 }

describe('no celular', () => {
  it('a lista vem agrupada por dia e, por valor, a data volta para a linha', () => {
    render(<ListaDeTransacoes transacoes={[gasto('09', 'Loja A'), gasto('09', 'Loja B', -90), gasto('05', 'Loja C')]} totais={totais} />)

    expect(screen.getAllByRole('rowheader').map((d) => d.textContent)).toEqual(['sex, 09 out', 'seg, 05 out'])
    expect(screen.queryByText(/09 out · Supermercado/)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /filtros/i }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Ordenar por' }), { target: { value: 'maior' } })

    expect(screen.queryAllByRole('rowheader')).toHaveLength(0)
    expect(screen.getAllByText(/09 out · Supermercado/)).toHaveLength(2)
  })

  it('a visão geral mostra as últimas 5 transações e abre as análises com um toque', () => {
    const painel: Painel = {
      ano: 2026, mes: 10, gastoNoMes: 70, gastoNoMesAnterior: 0, variacaoPercentual: null, mediaDiaria: 10, maiorGasto: null, ritmo: [], mapaDeCalor: [], principaisCategorias: [],
      transacoesRecentes: Array.from({ length: 7 }, (_, i) => gasto('09', `Loja ${i}`)),
    }
    render(<PainelDoMes painel={painel} />)

    expect(screen.getAllByText(/^Loja \d$/)).toHaveLength(5)
    expect(screen.queryByRole('region', { name: 'Mapa de calor' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /ver ritmo e mapa/i }))
    expect(screen.getByRole('region', { name: 'Mapa de calor' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Ritmo de gastos' })).toBeInTheDocument()
  })
})
