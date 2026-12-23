import { CreditCard } from 'lucide-react'
import { formatarMoeda } from '../../shared'
import type { SaidasPorMeio } from '../import'
import { partesDasSaidas } from './saidasPorMeio'

/** "A confirmar" é a compra avisada pelo atalho: só o extrato ou a fatura dizem se foi no débito ou no crédito. */
export function DivisaoDasSaidas({ porMeio, faturaPaga = 0 }: { porMeio: SaidasPorMeio | undefined; faturaPaga?: number }) {
  const partes = partesDasSaidas(porMeio)
  if (partes.length === 0 && faturaPaga === 0) return null
  return (
    <div className="flex items-start gap-2 text-texto-suave">
      <CreditCard aria-hidden className="mt-1 size-4 shrink-0 opacity-70" />
      <div className="flex flex-col gap-1">
        {partes.length > 0 && <p>Gastos do mês: {partes.map((p) => `${formatarMoeda(p.valor)} ${p.rotulo}`).join(' + ')}.</p>}
        {faturaPaga > 0 && <p>Fatura paga no mês: {formatarMoeda(faturaPaga)}, fora das saídas porque as compras já contaram no dia em que foram feitas.</p>}
      </div>
    </div>
  )
}
