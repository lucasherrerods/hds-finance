import { CircleCheck, CircleHelp, Clock } from 'lucide-react'
import type { Fatura } from './faturas'

/** Nulo quando não dá para saber se foi paga; aí não aparece nada. */
export function Situacao({ fatura }: { fatura: Fatura }) {
  if (fatura.paga === null) return null
  const [Icone, texto] = fatura.aberta
    ? [Clock, 'Aberta']
    : fatura.paga
      ? [CircleCheck, 'Paga']
      : [CircleHelp, 'Pagamento não encontrado']
  return (
    <span className={`flex items-center gap-1 text-sm ${fatura.aberta ? 'text-atencao' : fatura.paga ? 'text-entrada' : 'text-texto-suave'}`}>
      <Icone aria-hidden className="size-4 opacity-80" />
      {texto}
    </span>
  )
}
