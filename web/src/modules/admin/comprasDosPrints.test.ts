import { describe, expect, it } from 'vitest'
import { juntarPrints, lerPrint, lerValor } from './comprasDosPrints'

const hoje = '2026-12-10'
const item = (valor: string, loja: string, parcela = '') => `Outros\n\n${valor}\n\nO\n\n${loja}\n\nSAO\n\nPAULO BRA\n\n${parcela}\n`
const ler = (...textos: string[]) => juntarPrints(textos, hoje)

describe('lerPrint', () => {
  it('lê data, loja, valor e parcela no desenho da tela do Inter', () => {
    const texto = `all VIVO &\n\n9:41AM\n\nFaturas\n\nEVENTO MODELO\n\nCIDADE MODELO\n\nBRA\n\nQuinta, 26 de nov\n\n${item('-R$ 47,20', 'BARRACA MODELO')}
Quarta, 8 de jul\n\nOutros\n\n-R$ 45,00\n\nO\n\nCURSO Teste Sao\n\nPaulo\n\nBRA\n\nParcela 4 de 6\n\nAntecipar fatura`

    const { compras, topo } = lerPrint(texto, hoje)

    expect(compras).toEqual([
      { data: '2026-11-26', descricao: 'BARRACA MODELO', valor: 47.2, estorno: false, parcela: null, conferir: false },
      { data: '2026-07-08', descricao: 'CURSO Teste', valor: 45, estorno: false, parcela: 'Parcela 4 de 6', conferir: false },
    ])
    expect(topo).toContain('EVENTO MODELO')
  })

  it('não confunde o total no alto da tela com uma compra', () => {
    expect(lerPrint(`Fatura atual\nR$ 1.234,56\nQuinta, 26 de nov\n${item('-R$ 47,20', 'LOJA')}`, hoje).compras.map((c) => c.valor)).toEqual([47.2])
  })

  it('acha o ano pelo dia da semana', () => {
    // 20 de dezembro ainda não chegou em 2026; em 2025 foi um sábado.
    expect(lerPrint(`Sábado, 20 de dez\n${item('-R$ 1,00', 'LOJA')}`, hoje).compras[0]).toMatchObject({ data: '2025-12-20', conferir: false })
    expect(lerPrint(`Domingo, 26 de nov\n${item('-R$ 1,00', 'LOJA')}`, hoje).compras[0].data).toBe('2023-11-26')
    expect(lerPrint(`Segunda, 26 de nov\n${item('-R$ 1,00', 'LOJA')}`, hoje).compras[0]).toMatchObject({ data: '2026-11-26', conferir: true })
  })

  it('marca para conferir o valor ilegível e o que veio sem sinal', () => {
    const { compras } = lerPrint(`Quinta, 26 de nov\n${item('-R$ 4720', 'LOJA UM')}${item('R$ 20,00', 'LOJA DOIS')}`, hoje)

    expect(compras[0]).toMatchObject({ valor: null, conferir: true })
    expect(compras[1]).toMatchObject({ valor: 20, estorno: true, conferir: true })
  })
})

describe('lerValor', () => {
  it.each([
    ['1.234,56', 1234.56],
    ['151/18', 151.18],
    ['7,30', 7.3],
    ['3100', null],
    ['12.34,56', null],
    ['0,00', null],
  ])('%s', (texto, esperado) => expect(lerValor(texto)).toBe(esperado))
})

describe('juntarPrints', () => {
  const a = item('-R$ 10,00', 'LOJA A')
  const b = item('-R$ 20,00', 'PADARIA B')
  const c = item('-R$ 30,00', 'MERCADO C')
  const d = item('-R$ 40,00', 'POSTO D')
  const dia = (n: number) => `${['Terça', 'Quarta', 'Quinta'][n - 24]}, ${n} de nov\n`
  const valores = (...textos: string[]) => ler(...textos).compras.map((x) => x.valor)

  it('conta uma vez só o que aparece em dois prints seguidos, em qualquer ordem', () => {
    const um = dia(26) + a + b + dia(25) + c
    const dois = dia(25) + c + dia(24) + d

    expect(valores(um, dois)).toEqual([10, 20, 30, 40])
    expect(valores(dois, um)).toEqual([10, 20, 30, 40])
    expect(valores(um, um, dois)).toEqual([10, 20, 30, 40])
    expect(ler(um, dois).buracos).toBe(0)
  })

  it('duas compras iguais no mesmo dia continuam duas', () => {
    expect(valores(dia(26) + a + a + b, a + b + dia(25) + c)).toEqual([10, 10, 20, 30])
  })

  it('completa a compra cortada embaixo com o print seguinte', () => {
    const cortada = dia(26) + a + 'Outros\n-R$ 20,00\n\nAntecipar fatura'

    expect(ler(cortada, b + dia(25) + c).compras.map((x) => [x.data, x.descricao, x.valor, x.conferir])).toEqual([
      ['2026-11-26', 'LOJA A', 10, false],
      ['2026-11-26', 'PADARIA B', 20, false],
      ['2026-11-25', 'MERCADO C', 30, false],
    ])
  })

  it('avisa quando dois prints não se ligam', () => {
    expect(ler(dia(26) + a, dia(24) + d).buracos).toBe(1)
    expect(ler(dia(26) + a, 'LOJA A\nSAO\nPAULO BRA\n' + dia(24) + d).buracos).toBe(0)
  })

  it('avisa quando a primeira compra da lista está cortada no topo', () => {
    const cortado = 'EVENTO MODELO\nCIDADE MODELO\nBRA\n' + dia(25) + c

    expect(ler(cortado).comecoCortado).toBe(true)
    expect(ler(cortado, dia(26) + a + item('-R$ 20,00', 'EVENTO MODELO')).comecoCortado).toBe(false)
  })

  it('herda a data cortada no topo e pede para conferir', () => {
    expect(ler(dia(26) + a, b + dia(25) + c).compras[1]).toMatchObject({ data: '2026-11-26', conferir: true })
  })

  it('imagem que não é da fatura não traz nada', () => {
    expect(ler('Uma foto qualquer')).toEqual({ compras: [], buracos: 0, comecoCortado: false })
  })
})
