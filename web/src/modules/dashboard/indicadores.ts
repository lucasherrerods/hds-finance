import { formatarMesCurto } from '../../shared'
import type { ResumoMensal } from '../import'

export type Indicador = {
  rotulo: string
  valor: number | null
  tipo: 'entrada' | 'saida' | 'neutro'
  /** Em pontos percentuais, comparado com o mês anterior. Nulo quando não há como comparar. */
  variacao: number | null
  /** O mesmo número nos últimos meses, até o atual, para a linha pequena. */
  serie: number[]
}

const MESES_NA_SERIE = 6

function variacao(atual: number | null, anterior: number | null | undefined): number | null {
  if (atual === null || anterior === null || anterior === undefined || anterior === 0) return null
  return ((atual - anterior) / Math.abs(anterior)) * 100
}

/** Os números do último mês do extrato, cada um comparado com o mês anterior. */
export function indicadoresDoMes(meses: ResumoMensal[]): Indicador[] {
  const atual = meses.at(-1)
  if (!atual) return []
  const anterior = meses.at(-2)
  const recentes = meses.slice(-MESES_NA_SERIE)

  return [
    { rotulo: 'Entrou', valor: atual.entradas, tipo: 'entrada', variacao: variacao(atual.entradas, anterior?.entradas), serie: recentes.map((m) => m.entradas) },
    { rotulo: 'Saiu', valor: atual.saidas, tipo: 'saida', variacao: variacao(atual.saidas, anterior?.saidas), serie: recentes.map((m) => m.saidas) },
    { rotulo: 'Sobrou', valor: atual.resultado, tipo: 'neutro', variacao: variacao(atual.resultado, anterior?.resultado), serie: recentes.map((m) => m.resultado) },
  ]
}

export type TotaisDoPeriodo = {
  entradas: number
  saidas: number
  resultado: number
  aplicado: number
  resgatado: number
  aplicadoAcumulado: number
  mediaDeSaidas: number
}

export function totaisDoPeriodo(meses: ResumoMensal[]): TotaisDoPeriodo {
  const somar = (valor: (m: ResumoMensal) => number) => meses.reduce((total, m) => total + valor(m), 0)
  const saidas = somar((m) => m.saidas)
  return {
    entradas: somar((m) => m.entradas),
    saidas,
    resultado: somar((m) => m.resultado),
    aplicado: somar((m) => m.investimentos.aplicado),
    resgatado: somar((m) => m.investimentos.resgatado),
    aplicadoAcumulado: meses.at(-1)?.investimentos.aplicadoAcumulado ?? 0,
    mediaDeSaidas: meses.length > 0 ? saidas / meses.length : 0,
  }
}

export function periodoDosMeses(meses: ResumoMensal[]): string {
  const [primeiro, ultimo] = [meses.at(0), meses.at(-1)]
  if (!primeiro || !ultimo) return ''
  const inicio = formatarMesCurto(primeiro.ano, primeiro.mes)
  const fim = formatarMesCurto(ultimo.ano, ultimo.mes)
  return inicio === fim ? fim : `${inicio} – ${fim}`
}
