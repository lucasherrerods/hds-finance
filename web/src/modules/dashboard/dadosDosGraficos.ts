import { formatarMesCurto } from '../../shared'
import type { ResumoMensal } from '../import'

export type PontoDeEntradasESaidas = { rotulo: string; entradas: number; saidas: number; mediaDasSaidas?: number }

const MESES_DA_MEDIA = 3

export const MESES_NO_GRAFICO = 12

/** Os meses chegam da api em ordem cronológica; aqui só se escolhe o recorte e o rótulo. */
export function dadosDeEntradasESaidas(meses: ResumoMensal[]): PontoDeEntradasESaidas[] {
  const inicio = Math.max(0, meses.length - MESES_NO_GRAFICO)
  return meses.slice(inicio).map((m, i) => {
    const ate = inicio + i + 1
    const janela = ate >= MESES_DA_MEDIA ? meses.slice(ate - MESES_DA_MEDIA, ate) : []
    const ponto: PontoDeEntradasESaidas = { rotulo: formatarMesCurto(m.ano, m.mes), entradas: m.entradas, saidas: m.saidas }
    if (janela.length) ponto.mediaDasSaidas = Math.round((janela.reduce((soma, j) => soma + j.saidas, 0) / MESES_DA_MEDIA) * 100) / 100
    return ponto
  })
}

/** Chaves `ano-mes` do mês em que mais sobrou e do que menos sobrou; nada com menos de 3 meses ou se todos empatam. */
export function melhorEPiorMes(meses: ResumoMensal[]): { melhor?: string; pior?: string } {
  if (meses.length < MESES_DA_MEDIA) return {}
  const melhor = meses.reduce((a, b) => (b.resultado > a.resultado ? b : a))
  const pior = meses.reduce((a, b) => (b.resultado < a.resultado ? b : a))
  if (melhor.resultado === pior.resultado) return {}
  return { melhor: `${melhor.ano}-${melhor.mes}`, pior: `${pior.ano}-${pior.mes}` }
}
