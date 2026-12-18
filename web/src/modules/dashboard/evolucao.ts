import type { ResumoMensal } from '../import'
import { gruposDoMes } from './gruposDoMes'

const centavos = (valor: number) => Math.round(valor * 100) / 100
const media = (valores: number[]) => (valores.length ? valores.reduce((s, v) => s + v, 0) / valores.length : 0)

const GRUPOS_NA_VARIACAO = 5

export type SeriesDoPeriodo = { entradas: number[]; saidas: number[] }

/** Os números de cada mês, na ordem em que vieram da api, para as linhas pequenas dos cartões. */
export function seriesDoPeriodo(meses: ResumoMensal[]): SeriesDoPeriodo {
  return {
    entradas: meses.map((m) => m.entradas),
    saidas: meses.map((m) => m.saidas),
  }
}

/** Quanto das entradas sobrou, de 0 a 100 (negativo quando saiu mais do que entrou). Nulo sem entradas. */
export function percentualGuardado(entradas: number, saidas: number): number | null {
  return entradas > 0 ? Math.round(((entradas - saidas) / entradas) * 100) : null
}

export type GrupoNoPeriodo = { grupo: string; valor: number }

/** Os gastos de todos os meses do período, juntos por grupo. */
export function gruposDoPeriodo(meses: ResumoMensal[]): GrupoNoPeriodo[] {
  return gruposDoMes(meses.flatMap((m) => m.gastosPorCategoria)).map((g) => ({ grupo: g.grupo, valor: g.total }))
}

export type VariacaoDoGrupo = { grupo: string; antes: number; depois: number; diferenca: number }

/**
 * A média por mês de cada grupo na primeira metade do período contra a da segunda: mostra o que subiu ou caiu,
 * sem um mês só decidir. Num período ímpar, o mês do meio fica de fora.
 */
export function variacaoDosGrupos(meses: ResumoMensal[]): VariacaoDoGrupo[] {
  if (meses.length < 2) return []
  const metade = Math.floor(meses.length / 2)
  const [primeira, segunda] = [meses.slice(0, metade), meses.slice(meses.length - metade)]
  const porMes = (parte: ResumoMensal[], grupo: string) =>
    media(parte.map((m) => gruposDoMes(m.gastosPorCategoria).find((g) => g.grupo === grupo)?.total ?? 0))

  return gruposDoPeriodo(meses)
    .map(({ grupo }) => {
      const antes = centavos(porMes(primeira, grupo))
      const depois = centavos(porMes(segunda, grupo))
      return { grupo, antes, depois, diferenca: centavos(depois - antes) }
    })
    .filter((v) => v.diferenca !== 0)
    .sort((a, b) => Math.abs(b.diferenca) - Math.abs(a.diferenca))
    .slice(0, GRUPOS_NA_VARIACAO)
}
