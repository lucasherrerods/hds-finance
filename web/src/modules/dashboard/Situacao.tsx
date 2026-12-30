import { CircleCheck, CircleHelp, Clock } from 'lucide-react'
import { Etiqueta } from '../../shared'
import type { Fatura } from './faturas'

/** Nulo quando não dá para saber se foi paga; aí não aparece nada. */
export function Situacao({ fatura }: { fatura: Fatura }) {
  if (fatura.paga === null) return null
  if (fatura.aberta)
    return (
      <Etiqueta tom="atencao" icone={Clock}>
        Aberta
      </Etiqueta>
    )
  if (fatura.paga)
    return (
      <Etiqueta tom="bom" icone={CircleCheck}>
        Paga
      </Etiqueta>
    )
  return <Etiqueta icone={CircleHelp}>Pagamento não encontrado</Etiqueta>
}
