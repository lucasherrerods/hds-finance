import { CreditCard } from 'lucide-react'
import { formatarMoeda } from '../../shared'
import type { SaidasPorMeio } from '../import'
import { partesDasSaidas } from './saidasPorMeio'

/** "A confirmar" é a compra avisada pelo atalho: só o extrato ou a fatura dizem se foi no débito ou no crédito. */
export function DivisaoDasSaidas({ porMeio }: { porMeio: SaidasPorMeio | undefined }) {
  const partes = partesDasSaidas(porMeio)
  if (partes.length === 0) return null
  return (
    <p className="flex items-start gap-2 text-texto-suave">
      <CreditCard aria-hidden className="mt-1 size-4 shrink-0 opacity-70" />
      <span>
        Das saídas, {partes.map((p) => `${formatarMoeda(p.valor)} ${p.rotulo}`).join(' · ')}.
      </span>
    </p>
  )
}
