import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Carteira, ResumoMensal, TransacaoCategorizada } from '../import'
import { InvestimentosDoPeriodo } from './InvestimentosDoPeriodo'

const mes: ResumoMensal = {
  ano: 2026,
  mes: 11,
  entradas: 4000,
  saidas: 1000,
  resultado: 3000,
  investimentosETransferencias: -1000,
  saldoInicial: null,
  saldoFinal: null,
  gastosPorCategoria: [],
  investimentos: { aplicado: 1000, resgatado: 0, aplicadoAcumulado: 1000 },
}

const carteira: Carteira = {
  produtos: [
    { nome: 'Cdb Reserva', classe: 'RendaFixa', aplicado: 3000 },
    { nome: 'Bolsa (B3)', classe: 'RendaVariavel', aplicado: 1000 },
    { nome: 'Cdb Antigo', classe: 'RendaFixa', aplicado: -12 },
  ],
  porMes: [{ ano: 2026, mes: 11, rendaFixa: 3000, rendaVariavel: 1000 }],
  proventos: [
    { data: '2026-10-09', ativo: 'ABCD11', valor: 1 },
    { data: '2026-11-09', ativo: 'ABCD11', valor: 2.5 },
    { data: '2026-11-16', ativo: 'WXYZ11', valor: 5.7 },
  ],
  totalDeProventos: 9.2,
}

const interna = 'Investimentos e transferências'
const transacoes: TransacaoCategorizada[] = [
  { data: '2026-11-28', descricao: 'Aplicação Cdb Reserva', categoria: interna, valor: -5010, investimento: true },
  { data: '2026-11-28', descricao: 'Resgate Cdb Antigo', categoria: interna, valor: 5000, investimento: true },
  { data: '2026-11-03', descricao: 'Débito B3 Nota Bov', categoria: interna, valor: -1000, investimento: true },
]

describe('InvestimentosDoPeriodo', () => {
  it('mostra o total aplicado hoje e cada produto com a classe', () => {
    render(<InvestimentosDoPeriodo meses={[mes]} transacoes={transacoes} carteira={carteira} />)

    expect(screen.getByRole('region', { name: 'Aplicado hoje' })).toHaveTextContent('R$ 4.000,00')
    const produtos = within(screen.getByRole('region', { name: 'Onde está o dinheiro' }))
    expect(produtos.getByText('Cdb Reserva')).toBeInTheDocument()
    expect(produtos.getByText('Bolsa (B3)')).toBeInTheDocument()
    expect(produtos.queryByText('Cdb Antigo')).not.toBeInTheDocument()
    expect(screen.getByText(/sem cotação nem rendimento/i)).toBeInTheDocument()
  })

  it('mostra os proventos do mês e troca para todos nas abas', () => {
    render(<InvestimentosDoPeriodo meses={[mes]} transacoes={transacoes} carteira={carteira} />)

    const proventos = within(screen.getByRole('region', { name: 'Proventos' }))
    expect(proventos.getByText('WXYZ11')).toBeInTheDocument()
    expect(proventos.getByText('R$ 8,20')).toBeInTheDocument()

    fireEvent.click(proventos.getByRole('tab', { name: 'Todos' }))
    expect(proventos.getByText('R$ 9,20')).toBeInTheDocument()
  })

  it('não mostra mais os cards de aplicado e resgatado', () => {
    render(<InvestimentosDoPeriodo meses={[mes]} transacoes={transacoes} carteira={carteira} />)

    expect(screen.queryByRole('group', { name: 'Resgatado' })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Resgatado' })).not.toBeInTheDocument()
  })

  it('junta a troca do mesmo dia numa linha só', () => {
    render(<InvestimentosDoPeriodo meses={[mes]} transacoes={transacoes} carteira={carteira} />)

    const lista = within(screen.getByRole('region', { name: 'Movimentações' }))
    expect(lista.getByText('Troca entre investimentos')).toBeInTheDocument()
    expect(lista.queryByText('Resgate Cdb Antigo')).not.toBeInTheDocument()
    expect(lista.getByText('Débito B3 Nota Bov')).toBeInTheDocument()
  })

  it('o mês a mês mostra os 8 mais recentes, diz se aplicou ou resgatou e abre o resto em Ver todos', () => {
    const meses = Array.from({ length: 10 }, (_, i) => ({
      ...mes,
      ano: 2026,
      mes: i + 1,
      investimentos: { aplicado: i === 9 ? 0 : 500, resgatado: i === 9 ? 200 : 0, aplicadoAcumulado: 1000 },
    }))
    render(<InvestimentosDoPeriodo meses={meses} transacoes={[]} carteira={carteira} />)

    const secao = within(screen.getByRole('region', { name: 'Investimentos por mês' }))
    expect(secao.getAllByRole('listitem')).toHaveLength(8)
    expect(secao.getAllByRole('listitem')[0]).toHaveTextContent(/resgatou/)
    expect(secao.getAllByRole('listitem')[1]).toHaveTextContent(/aplicou/)

    fireEvent.click(secao.getByRole('button', { name: 'Ver todos (10)' }))
    expect(secao.getAllByRole('listitem')).toHaveLength(10)
  })
})
