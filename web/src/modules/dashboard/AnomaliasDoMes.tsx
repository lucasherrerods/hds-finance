import { CopyCheck, TriangleAlert } from 'lucide-react'
import { formatarData, formatarMoeda } from '../../shared'
import type { Anomalia } from '../import'

/** O que pede um olhar no mês: gasto muito acima do costume da categoria e cobrança que pode ter vindo em dobro. */
export function AnomaliasDoMes({ anomalias }: { anomalias: Anomalia[] }) {
  if (anomalias.length === 0) return null

  return (
    <section aria-label="Vale conferir" className="flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
      <h3 className="flex items-center gap-2 text-sm font-medium tracking-wider text-texto-suave uppercase">
        <TriangleAlert aria-hidden className="size-4 opacity-70" />
        Vale conferir
      </h3>
      <ul className="flex flex-col gap-4">
        {anomalias.map((a) => {
          const duplicada = a.tipo === 'PossivelDuplicada'
          const Icone = duplicada ? CopyCheck : TriangleAlert
          return (
            <li key={`${a.tipo}-${a.chave}`} className="flex items-start gap-3">
              <span aria-hidden className="mt-1 grid size-8 shrink-0 place-items-center rounded-xl bg-calor-1 text-saida">
                <Icone className="size-4" />
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <strong className="break-words">{a.descricao}</strong>
                  <span className="font-semibold tabular-nums">{formatarMoeda(a.valor)}</span>
                </span>
                <span className="text-sm text-texto-suave">
                  {duplicada
                    ? `Mesmo valor e mesma descrição duas vezes em ${formatarData(a.data)}: pode ser cobrança em dobro.`
                    : `${formatarData(a.data)}, em ${a.categoria}: o costume da categoria é ${formatarMoeda(a.referencia)} por compra.`}
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
