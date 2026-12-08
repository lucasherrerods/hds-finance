import { describe, expect, it } from 'vitest'
import type { ResumoMensal } from '../import'
import type { Carteira } from '../import'
import { agruparTrocas, proventosDoPeriodo, movimentacoesDeInvestimento, resumoDosInvestimentos, totaisDaCarteira } from './investimentos'

function mes(numero: number, entradas: number, aplicado: number, resgatado: number): ResumoMensal {
  return {
    ano: 2026,
    mes: numero,
    entradas,
    saidas: 0,
    resultado: entradas,
    investimentosETransferencias: resgatado - aplicado,
    saldoInicial: null,
    saldoFinal: null,
    gastosPorCategoria: [],
    investimentos: { aplicado, resgatado, aplicadoAcumulado: 0 },
  }
}

describe('investimentos', () => {
  it('junta os meses e diz quanto do que entrou foi investido', () => {
    expect(resumoDosInvestimentos([mes(9, 4000, 1000, 0), mes(10, 4000, 500, 300), mes(11, 2000, 0, 0)])).toEqual({
      aplicado: 1500,
      resgatado: 300,
      liquido: 1200,
      taxaDeInvestimento: 12,
      mesesComAplicacao: 2,
      maiorAplicacao: { ano: 2026, mes: 9, valor: 1000 },
    })
  })

  it('sem aplicação líquida, não há taxa', () => {
    expect(resumoDosInvestimentos([mes(9, 4000, 0, 500)]).taxaDeInvestimento).toBeNull()
  })

  it('lista só aplicações e resgates, sem pagamento de fatura, da mais nova para a mais antiga', () => {
    const lista = movimentacoesDeInvestimento([
      { data: '2026-10-01', descricao: 'Aplicação CDB', categoria: 'Investimentos e transferências', valor: -1000, investimento: true },
      { data: '2026-10-05', descricao: 'Mercado', categoria: 'Supermercado', valor: -50 },
      { data: '2026-10-07', descricao: 'Pagamento efetuado Pagamento Fatura', categoria: 'Investimentos e transferências', valor: -800 },
      { data: '2026-10-09', descricao: 'Resgate CDB', categoria: 'Investimentos e transferências', valor: 300, investimento: true },
    ])
    expect(lista.map((t) => t.descricao)).toEqual(['Resgate CDB', 'Aplicação CDB'])
  })

  it('soma a carteira por classe, sem contar produto zerado', () => {
    const carteira: Carteira = {
      produtos: [
        { nome: 'Cdb Reserva', classe: 'RendaFixa', aplicado: 3000 },
        { nome: 'Bolsa (B3)', classe: 'RendaVariavel', aplicado: 1000 },
        { nome: 'Cdb Antigo', classe: 'RendaFixa', aplicado: -40 },
      ],
      porMes: [],
      proventos: [],
      totalDeProventos: 0,
    }

    expect(totaisDaCarteira(carteira)).toEqual({ rendaFixa: 3000, rendaVariavel: 1000, total: 4000 })
  })

  it('junta numa linha só a troca entre investimentos feita no mesmo dia', () => {
    const interna = 'Investimentos e transferências'
    const itens = agruparTrocas([
      { data: '2026-11-28', descricao: 'Aplicação Cdb Novo', categoria: interna, valor: -5010, investimento: true },
      { data: '2026-11-28', descricao: 'Resgate Cdb Velho', categoria: interna, valor: 3000, investimento: true },
      { data: '2026-11-28', descricao: 'Resgate Cdb Velho', categoria: interna, valor: 2000, investimento: true },
      { data: '2026-11-25', descricao: 'Resgate Cdb Velho', categoria: interna, valor: 100, investimento: true },
    ])

    expect(itens).toEqual([
      { tipo: 'troca', data: '2026-11-28', quantidade: 3, liquido: -10 },
      { tipo: 'movimento', transacao: expect.objectContaining({ data: '2026-11-25', valor: 100 }) },
    ])
  })
})

describe('proventosDoPeriodo', () => {
  const proventos = [
    { data: '2025-12-15', ativo: 'ABCD11', valor: 3 },
    { data: '2026-10-15', ativo: 'ABCD11', valor: 2.5 },
    { data: '2026-11-09', ativo: 'ABCD11', valor: 2.5 },
    { data: '2026-11-16', ativo: 'WXYZ11', valor: 5.7 },
  ]
  const referencia = { ano: 2026, mes: 11 }

  it('no mês soma só o mês de referência, do maior para o menor', () => {
    expect(proventosDoPeriodo(proventos, 'mes', referencia)).toEqual({
      total: 8.2,
      porAtivo: [
        { ativo: 'WXYZ11', valor: 5.7 },
        { ativo: 'ABCD11', valor: 2.5 },
      ],
    })
  })

  it('no ano soma o ano de referência', () => {
    expect(proventosDoPeriodo(proventos, 'ano', referencia).porAtivo).toEqual([
      { ativo: 'WXYZ11', valor: 5.7 },
      { ativo: 'ABCD11', valor: 5 },
    ])
  })

  it('em todos soma tudo', () => {
    expect(proventosDoPeriodo(proventos, 'todos', referencia).total).toBe(13.7)
  })
})
