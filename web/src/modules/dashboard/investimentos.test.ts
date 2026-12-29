import { describe, expect, it } from 'vitest'
import type { ResumoMensal } from '../import'
import type { Carteira } from '../import'
import { agruparTrocas, movimentacoesDeInvestimento, paginaDoAtivo, resumoDosInvestimentos, serieDeProventos, totaisDaCarteira } from './investimentos'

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

describe('paginaDoAtivo', () => {
  it.each([
    ['ABCD11', 'FII EXEMPLO RESP LIM', 'fiis/abcd11'],
    ['ABCD12', 'EXEMPLO FDO INV IMOB', 'fiis/abcd11'],
    ['EFGH11', 'EXEMPLO FUNDO DE INDICE', 'etfs/efgh11'],
    ['IJKL11', 'EMPRESA EXEMPLO S.A.', 'acoes/ijkl11'],
    ['MNOP3', 'EMPRESA EXEMPLO S.A.', 'acoes/mnop3'],
    ['QRST34', 'EXEMPLO INC.', 'bdrs/qrst34'],
  ])('%s (%s) abre %s', (codigo, nome, caminho) => {
    expect(paginaDoAtivo({ codigo, nome, classe: 'RendaVariavel' })).toBe(`https://investidor10.com.br/${caminho}/`)
  })

  it('renda fixa e código estranho não têm página', () => {
    expect(paginaDoAtivo({ codigo: null, nome: 'CDB', classe: 'RendaFixa' })).toBeNull()
    expect(paginaDoAtivo({ codigo: '../x', nome: 'X', classe: 'RendaVariavel' })).toBeNull()
  })
})

describe('investimentos', () => {
  it('junta os meses e diz quanto do que entrou foi investido', () => {
    expect(resumoDosInvestimentos([mes(9, 4000, 1000, 0), mes(10, 4000, 500, 300), mes(11, 2000, 0, 0)])).toEqual({
      aplicado: 1500,
      resgatado: 300,
      liquido: 1200,
      taxaDeInvestimento: 12,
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

describe('serieDeProventos', () => {
  const proventos = [
    { data: '2024-12-15', ativo: 'ABCD11', valor: 3 },
    { data: '2026-11-09', ativo: 'ABCD11', valor: 2.5 },
    { data: '2026-11-16', ativo: 'WXYZ11', valor: 5.7 },
    { data: '2027-01-04', ativo: 'WXYZ11', valor: 1 },
  ]

  it('por mês vai até o de referência, atravessa o ano e mostra os vazios zerados', () => {
    const serie = serieDeProventos(proventos, 'mes', { ano: 2027, mes: 1 }, 4)

    expect(serie.map((p) => [p.rotulo, p.total])).toEqual([
      ['out/26', 0],
      ['nov/26', 8.2],
      ['dez/26', 0],
      ['jan/27', 1],
    ])
    expect(serie[1].itens.map((p) => p.ativo)).toEqual(['WXYZ11', 'ABCD11'])
  })

  it('por ano começa no primeiro provento', () => {
    expect(serieDeProventos(proventos, 'ano', { ano: 2027, mes: 1 }, 12).map((p) => [p.chave, p.total])).toEqual([
      ['2024', 3],
      ['2025', 0],
      ['2026', 8.2],
      ['2027', 1],
    ])
  })
})
