import type { Recorrente } from './api'

const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** Quando a conta do mês corrente cai: "Vence sexta" nos próximos seis dias, "Dia 20" no resto. */
export function textoDoVencimentoDaConta(dia: number, hoje: Date): { texto: string; perto: boolean } {
  const ultimoDia = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate()
  const cai = Math.min(dia, ultimoDia)
  const faltam = cai - hoje.getDate()
  if (faltam < 0 || faltam > 6) return { texto: `Dia ${dia}`, perto: false }
  const quando = faltam === 0 ? 'hoje' : faltam === 1 ? 'amanhã' : SEMANA[(hoje.getDay() + faltam) % 7]
  return { texto: `Vence ${quando}`, perto: true }
}

/** A primeira conta que ainda vai cair, de hoje em diante. */
export const proximaConta = (contas: Recorrente[], hoje: Date) => contas.find((c) => c.dia >= hoje.getDate())
