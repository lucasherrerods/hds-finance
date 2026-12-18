import { describe, expect, it } from 'vitest'
import { mesesDeExemplo } from '../landing'
import type { Retrospectiva } from '../import'
import { conteudoDaImagem, conteudoDaRetrospectiva } from './imagemDoMes'

const mesDeExemplo = mesesDeExemplo.at(-1)!

describe('conteudoDaImagem', () => {
  it('traz o resultado, as somas e até cinco categorias', () => {
    const conteudo = conteudoDaImagem(mesDeExemplo, false)
    expect(conteudo.chamada).toBe('Sobrou no mês')
    expect(conteudo.resultado).toMatch(/3\.102,20/)
    expect(conteudo.categorias).toHaveLength(5)
    expect(conteudo.categorias[0]).toMatchObject({ nome: 'Alimentação', proporcao: 1 })
  })

  it('escondendo os valores, não sobra nenhum número em reais', () => {
    const texto = JSON.stringify(conteudoDaImagem(mesDeExemplo, true))
    expect(texto).not.toMatch(/\d,\d{2}/)
    expect(texto).toContain('%')
  })

  it('mês no vermelho diz que faltou', () => {
    expect(conteudoDaImagem({ ...mesDeExemplo, resultado: -10 }, false).chamada).toBe('Faltou no mês')
  })
})

describe('conteudoDaRetrospectiva', () => {
  const ano: Retrospectiva = {
    ano: 2026,
    meses: 12,
    entradas: 60000,
    saidas: 45000,
    sobra: 15000,
    percentualGuardado: 25,
    investido: 10000,
    mesMaisCaro: { ano: 2026, mes: 12, valor: 6000 },
    mesMaisEconomico: { ano: 2026, mes: 2, valor: 3000 },
    categorias: [
      { categoria: 'Supermercado', valor: 9000 },
      { categoria: 'Restaurantes', valor: 3000 },
    ],
    maiorGasto: null,
    lugarMaisFrequente: null,
    diaDaSemana: 5,
  }

  it('mostra o ano, o que sobrou e quanto das entradas foi guardado', () => {
    const conteudo = conteudoDaRetrospectiva(ano, false)
    expect(conteudo.titulo).toBe('Retrospectiva 2026')
    expect(conteudo.chamada).toBe('Sobrou no ano (25% das entradas)')
    expect(conteudo.categorias.map((c) => c.proporcao)).toEqual([1, 1 / 3])
  })

  it('escondendo os valores, as categorias viram percentuais', () => {
    const conteudo = conteudoDaRetrospectiva(ano, true)
    expect(conteudo.resultado).toBe('R$ •••')
    expect(conteudo.categorias.map((c) => c.valor)).toEqual(['75%', '25%'])
  })
})
