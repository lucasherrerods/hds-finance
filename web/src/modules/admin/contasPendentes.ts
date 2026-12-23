import type { Recorrente } from './api'

export type ContasAPagarDoMes = { contas: Recorrente[]; total: number; ate: number }

/** As recorrentes confirmadas que ainda não saíram neste mês, da mais próxima para a mais distante. */
export function contasAPagar(recorrentes: Recorrente[]): ContasAPagarDoMes | null {
  const contas = recorrentes.filter((r) => r.situacao === 'Pendente' && !r.sugerido).sort((a, b) => a.dia - b.dia)
  if (contas.length === 0) return null
  return { contas, total: Math.round(contas.reduce((s, r) => s + r.valor, 0) * 100) / 100, ate: contas.at(-1)!.dia }
}
