import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Carteira, ResumoMensal, TransacaoCategorizada } from '../import'
import { ativosComCor } from './investimentos'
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

  it('mostra os proventos em barras e, ao tocar num mês, o que cada ativo pagou nele', () => {
    render(<InvestimentosDoPeriodo meses={[mes]} transacoes={transacoes} carteira={carteira} />)

    const proventos = within(screen.getByRole('region', { name: 'Proventos' }))
    expect(proventos.getByRole('button', { name: /nov\/26: R\$\s8,20/ })).toHaveAttribute('aria-pressed', 'true')
    expect(proventos.getByText('WXYZ11')).toBeInTheDocument()

    fireEvent.click(proventos.getByRole('button', { name: /out\/26/ }))
    expect(proventos.queryByText('WXYZ11')).not.toBeInTheDocument()
    expect(proventos.getByText('ABCD11')).toBeInTheDocument()

    fireEvent.click(proventos.getByRole('tab', { name: 'Ano' }))
    expect(proventos.getByRole('button', { name: /2026: R\$\s9,20/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('com a posição da B3, mostra quanto vale, a data e cada ativo, e deixa apagar', () => {
    const aoApagar = vi.fn()
    const valor = {
      data: '2026-12-29',
      total: 5500,
      rendaFixa: 3000,
      rendaVariavel: 2500,
      ativos: [
        { nome: 'EMPRESA EXEMPLO', codigo: 'ABCD3', classe: 'RendaVariavel' as const, quantidade: 100, valor: 2500, soNoExtrato: false },
        { nome: 'Cdb Reserva', codigo: null, classe: 'RendaFixa' as const, quantidade: null, valor: 3000, soNoExtrato: true },
      ],
    }
    render(<InvestimentosDoPeriodo meses={[mes]} transacoes={transacoes} carteira={{ ...carteira, valor }} aoApagarPosicao={aoApagar} />)

    const topo = screen.getByRole('region', { name: 'Vale hoje' })
    expect(topo).toHaveTextContent('R$ 5.500,00')
    expect(topo).toHaveTextContent('29/12/2026')
    const produtos = within(screen.getByRole('region', { name: 'Onde está o dinheiro' }))
    expect(produtos.getByRole('link', { name: 'ABCD3 no Investidor10' })).toHaveAttribute('href', 'https://investidor10.com.br/acoes/abcd3/')
    expect(produtos.getByTitle('EMPRESA EXEMPLO')).toHaveTextContent('100 un. · 45,5%')
    expect(produtos.getByText('valor aplicado, fora da B3 · 54,5%')).toBeInTheDocument()
    expect(produtos.queryByText(/Valores do arquivo/)).not.toBeInTheDocument()
    expect(produtos.queryByText('Vale')).not.toBeInTheDocument()
    expect(produtos.queryByText('Bolsa (B3)')).not.toBeInTheDocument()

    fireEvent.click(produtos.getByRole('button', { name: 'Apagar posição' }))
    expect(aoApagar).toHaveBeenCalledOnce()
  })

  it('separa os CDBs pelo vencimento e abre a lista inteira num modal', () => {
    const cdb = (i: number) => ({ nome: 'CDB BANCO', codigo: null, classe: 'RendaFixa' as const, quantidade: 1, valor: 100 + i, soNoExtrato: false, titulo: `CDB${i}`, vencimento: `2028-01-0${i}` })
    const valor = { data: '2026-12-29', total: 828, rendaFixa: 828, rendaVariavel: 0, ativos: [1, 2, 3, 4, 5, 6, 7, 8].map(cdb) }
    render(<InvestimentosDoPeriodo meses={[mes]} transacoes={[]} carteira={{ ...carteira, valor }} />)

    const fixa = within(screen.getByRole('region', { name: 'Renda fixa' }))
    expect(fixa.getAllByRole('listitem')).toHaveLength(2)
    expect(fixa.getAllByRole('listitem')[0]).toHaveTextContent('vence 08/01/2028')
    fireEvent.click(screen.getByRole('button', { name: 'Ver todos (8)' }))
    expect(within(screen.getByRole('dialog', { name: 'Todos os investimentos' })).getAllByRole('listitem')).toHaveLength(8)
  })

  it('mostra quanto cada ativo rendeu, com sinal, e deixa informar o que falta', () => {
    const rendimento = { aplicado: 950, ganho: 50, percentual: 5.3, precoMedio: 9.5, desde: null, informado: false, proventos: 20, comProventos: 70 }
    const daBolsa = (codigo: string, valor: number) => ({ nome: 'EMPRESA', codigo, chave: codigo, classe: 'RendaVariavel' as const, quantidade: 100, valor, soNoExtrato: false })
    const cdb = { nome: 'CDB BANCO', codigo: null, chave: 'CDB1', titulo: 'CDB1', classe: 'RendaFixa' as const, quantidade: 1, valor: 990, soNoExtrato: false }
    const valor = {
      data: '2026-12-29', total: 2490, rendaFixa: 990, rendaVariavel: 1500,
      rendimentoVariavel: { aplicado: 950, ganho: 50, percentual: 5.3, semDados: 1 },
      ativos: [
        { ...daBolsa('ABCD3', 1000), rendimento },
        { ...daBolsa('EFGH3', 500), rendimento: null },
        { ...cdb, rendimento: { ...rendimento, aplicado: 1000, ganho: -10, percentual: -1, precoMedio: null, desde: '2026-12-01', informado: true, proventos: 0 } },
      ],
    }
    const aoInformar = vi.fn()
    render(<InvestimentosDoPeriodo meses={[mes]} transacoes={[]} carteira={{ ...carteira, valor }} aoInformarCusto={aoInformar} />)

    expect(screen.getByRole('region', { name: 'Renda variável' })).toHaveTextContent(/\+R\$\s50,00 \(\+5,3%\) em 1 de 2/)
    expect(screen.queryByRole('button', { name: /Informar/ })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ver todos (3)' }))
    const tela = within(screen.getByRole('dialog', { name: 'Todos os investimentos' }))
    expect(tela.getByText(/pagou em média R\$\s9,50 · R\$\s20,00 em proventos: \+R\$\s70,00 somando os dois/)).toBeInTheDocument()
    expect(tela.getByText(/aplicou R\$\s1.000,00 · desde 01\/12\/2026 · informado por você/)).toBeInTheDocument()
    expect(tela.getByText(/−R\$\s10,00 \(−1%\)/)).toBeInTheDocument()

    fireEvent.click(tela.getByRole('button', { name: 'Informar preço médio de EFGH3' }))
    fireEvent.change(tela.getByLabelText('Preço médio (R$)'), { target: { value: '4,80' } })
    fireEvent.click(tela.getByRole('button', { name: 'Guardar' }))
    expect(aoInformar).toHaveBeenCalledWith('EFGH3', 4.8)

    fireEvent.click(tela.getByRole('button', { name: 'Corrigir valor aplicado de CDB BANCO' }))
    fireEvent.click(tela.getByRole('button', { name: 'Apagar o que informei' }))
    expect(aoInformar).toHaveBeenLastCalledWith('CDB1', null)
  })

  it('dá a cada ativo um tom próprio e um id que não se repete', () => {
    const cdb = { nome: 'CDB BANCO', codigo: null, classe: 'RendaFixa' as const, quantidade: 1, valor: 100, soNoExtrato: false }
    const ativos = ativosComCor({ ...carteira, valor: { data: '2026-12-29', total: 300, rendaFixa: 300, rendaVariavel: 0, ativos: [cdb, cdb, cdb] } })

    expect(new Set(ativos.map((a) => a.id)).size).toBe(3)
    expect(new Set(ativos.map((a) => a.cor)).size).toBe(3)
  })

  it('não mostra mais os cards de resgatado, sequência e maior aplicação', () => {
    render(<InvestimentosDoPeriodo meses={[mes]} transacoes={transacoes} carteira={carteira} />)

    expect(screen.queryByRole('group', { name: 'Resgatado' })).not.toBeInTheDocument()
    expect(screen.queryByText('Sequência')).not.toBeInTheDocument()
    expect(screen.queryByText('Maior aplicação')).not.toBeInTheDocument()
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
