import { formatarMes } from '../../shared'

export type Indice = { ano: number; mes: number; percentual: number }

/** CDI, IPCA e Selic do Banco Central. Só a área admin traz; na demonstração não há. */
export type Indices = {
  cdi: Indice | null
  cdi12Meses: number | null
  ipca: Indice | null
  ipca12Meses: number | null
  selicMeta: number | null
  /** O aplicado acumulado a 100% do CDI do último mês publicado. Estimativa: o extrato não traz o rendimento. */
  rendimentoEstimado: number | null
}

export const formatarPercentual = (valor: number) =>
  `${valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`

export type ItemDosIndices = { rotulo: string; valor: string; detalhe: string }

/** Os índices que vieram, na ordem em que a tela mostra. */
export function itensDosIndices(indices: Indices): ItemDosIndices[] {
  const itens: ItemDosIndices[] = []
  if (indices.cdi) {
    itens.push({ rotulo: 'CDI no mês', valor: formatarPercentual(indices.cdi.percentual), detalhe: formatarMes(indices.cdi.ano, indices.cdi.mes) })
  }
  if (indices.cdi12Meses !== null) itens.push({ rotulo: 'CDI em 12 meses', valor: formatarPercentual(indices.cdi12Meses), detalhe: 'acumulado' })
  if (indices.ipca12Meses !== null) {
    itens.push({ rotulo: 'Inflação em 12 meses', valor: formatarPercentual(indices.ipca12Meses), detalhe: 'IPCA acumulado' })
  } else if (indices.ipca) {
    itens.push({ rotulo: 'IPCA no mês', valor: formatarPercentual(indices.ipca.percentual), detalhe: formatarMes(indices.ipca.ano, indices.ipca.mes) })
  }
  if (indices.selicMeta !== null) itens.push({ rotulo: 'Selic', valor: formatarPercentual(indices.selicMeta), detalhe: 'meta ao ano' })
  return itens
}

/** Juro real: quanto o CDI ganhou da inflação nos mesmos 12 meses. */
export function cdiAcimaDaInflacao(indices: Indices): number | null {
  if (indices.cdi12Meses === null || indices.ipca12Meses === null) return null
  return Math.round(((1 + indices.cdi12Meses / 100) / (1 + indices.ipca12Meses / 100) - 1) * 10000) / 100
}
