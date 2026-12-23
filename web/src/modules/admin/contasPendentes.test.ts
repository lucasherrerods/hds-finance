import { describe, expect, it } from 'vitest'
import type { Recorrente } from './api'
import { contasAPagar } from './contasPendentes'

const conta = (descricao: string, valor: number, dia: number, situacao: Recorrente['situacao'] = 'Pendente'): Recorrente => ({
  descricao, categoria: 'Contas da casa', grupo: 'Moradia', valor, dia, situacao, valorNoMes: null,
})

describe('contasAPagar', () => {
  it('soma só o que ainda não saiu e diz até quando', () => {
    const resumo = contasAPagar([conta('Luz', 100.1, 20), conta('Internet', 99.9, 12), conta('Aluguel', 900, 5, 'Paga')])

    expect(resumo?.contas.map((c) => c.descricao)).toEqual(['Internet', 'Luz'])
    expect(resumo).toMatchObject({ total: 200, ate: 20 })
  })

  it('a sugestão recusada ou ainda sem resposta não vira conta', () => {
    expect(contasAPagar([{ ...conta('Padaria', 30, 9), sugerido: true }])).toBeNull()
  })
})
