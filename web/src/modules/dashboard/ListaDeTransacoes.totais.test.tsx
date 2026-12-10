import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { TransacaoCategorizada } from '../import'
import { ListaDeTransacoes } from './ListaDeTransacoes'

const t = (descricao: string, categoria: string, valor: number, extra: Partial<TransacaoCategorizada> = {}) => ({ data: '2026-10-05', descricao, categoria, valor, ...extra })

const transacoes = [
  t('Salario', 'Entrada', 3000),
  t('Mercado A', 'Supermercado', -100),
  t('Mercado B', 'Supermercado', -50.5, { noCartao: true }),
  t('Estorno Mercado B', 'Supermercado', 20, { noCartao: true }),
  t('Mercado oculto', 'Supermercado', -999, { oculta: true }),
  t('Aplicacao CDB', 'Investimentos e transferências', -700),
  t('Resgate CDB', 'Investimentos e transferências', 200),
]

// Diferentes da soma da lista, para provar de onde vem cada número.
const doFechamento = { entradas: 5000, saidas: 1000, resultado: 4000 }

const abrir = () => render(<ListaDeTransacoes transacoes={transacoes} totais={doFechamento} />)
const escolher = (filtro: string, value: string) => fireEvent.change(screen.getByRole('combobox', { name: filtro }), { target: { value } })
const indicador = (nome: string) => screen.getByRole('group', { name: nome })

describe('números da lista de transações', () => {
  it('sem filtro, mostra o fechamento, e ordenar ou mostrar ocultas não muda isso', () => {
    abrir()
    escolher('Ordenar por', 'maior')
    fireEvent.click(screen.getByRole('switch'))

    expect(indicador('Receitas do mês')).toHaveTextContent('5.000,00')
    expect(indicador('Despesas do mês')).toHaveTextContent('1.000,00')
    expect(indicador('Resultado do mês')).toHaveTextContent('4.000,00')
  })

  it('com uma categoria, soma só ela: estorno abate o gasto e oculta não conta', () => {
    abrir()
    fireEvent.click(screen.getByRole('switch'))
    escolher('Categoria', 'Supermercado')

    expect(indicador('Receitas do filtro')).toHaveTextContent('R$ 0,00')
    expect(indicador('Despesas do filtro')).toHaveTextContent('130,50')
    expect(indicador('Resultado do filtro')).toHaveTextContent('-R$ 130,50')
  })

  it('a busca e o tipo também mudam os números, e limpar volta ao fechamento', () => {
    abrir()
    const busca = screen.getByRole('searchbox')
    fireEvent.change(busca, { target: { value: 'mercado a' } })
    expect(indicador('Despesas do filtro')).toHaveTextContent('100,00')

    fireEvent.change(busca, { target: { value: ' ' } })
    expect(indicador('Despesas do mês')).toHaveTextContent('1.000,00')

    // Investimento continua fora das despesas quando vem junto com outros gastos.
    escolher('Tipo', 'saidas')
    expect(indicador('Despesas do filtro')).toHaveTextContent('150,50')
  })

  it('a lista só é trocada, com a animação, quando o resultado muda', () => {
    abrir()
    const corpo = () => screen.getAllByRole('rowgroup').at(-1)
    const busca = screen.getByRole('searchbox')

    const inteira = corpo()
    escolher('Categoria', 'Supermercado')
    expect(corpo()).not.toBe(inteira)

    fireEvent.change(busca, { target: { value: 'mercado' } })
    const daBusca = corpo()
    fireEvent.change(busca, { target: { value: 'mercado ' } })
    expect(corpo()).toBe(daBusca)
  })

  it('filtrando só investimentos, soma o que entrou e saiu, sem chamar de receita', () => {
    abrir()
    escolher('Categoria', 'Investimentos e transferências')

    expect(indicador('Entradas do filtro')).toHaveTextContent('200,00')
    expect(indicador('Saídas do filtro')).toHaveTextContent('700,00')
    expect(screen.queryByRole('group', { name: /receitas/i })).not.toBeInTheDocument()
  })
})
