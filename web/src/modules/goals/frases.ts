import { formatarMes, formatarMoeda } from '../../shared'
import type { Objetivo } from './api'

export type Frase = { texto: string; tom: 'bom' | 'atencao' | 'neutro' }

/** A frase embaixo da barra: se dá tempo e o que falta para dar. As contas vêm da api. */
export function fraseDoObjetivo(o: Objetivo): Frase | null {
  if (o.realizado) return null
  if (o.vencido) return { texto: `O prazo passou e faltam ${formatarMoeda(o.falta)}.`, tom: 'atencao' }
  if (o.chegaNoPrazo) return { texto: `Guardando ${formatarMoeda(o.porMes!)} por mês, chega no prazo.`, tom: 'bom' }
  if (o.porMesNecessario !== null) return { texto: `Guarde ${formatarMoeda(o.porMesNecessario)} por mês para dar tempo.`, tom: o.chegaNoPrazo === false ? 'atencao' : 'neutro' }
  if (o.previsao) {
    const [ano, mes] = o.previsao.split('-').map(Number)
    return { texto: `Guardando ${formatarMoeda(o.porMes!)} por mês, chega em ${formatarMes(ano, mes).toLowerCase()}.`, tom: 'neutro' }
  }
  return { texto: `Faltam ${formatarMoeda(o.falta)}.`, tom: 'neutro' }
}
