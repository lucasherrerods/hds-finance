import { Barra, formatarMoeda } from '../../shared'
import type { GastoPorCategoria } from '../import'
import { IconeDaCategoria } from './IconeDaCategoria'

/** As categorias de uma fatura, da maior para a menor, como a api manda. */
export function GastosDaFatura({ gastos }: { gastos: GastoPorCategoria[] }) {
  const maior = Math.max(1, ...gastos.map((g) => g.valor))
  return (
    <ul className="flex flex-col gap-3">
      {gastos.map((g) => (
        <li key={g.categoria} className="flex flex-col gap-1">
          <span className="flex items-center justify-between gap-4">
            <span className="flex min-w-0 items-center gap-2">
              <IconeDaCategoria categoria={g.categoria} grupo={g.grupo} className="size-4 shrink-0 opacity-70" />
              <span className="wrap-anywhere">{g.categoria}</span>
            </span>
            <span className="font-semibold whitespace-nowrap tabular-nums">{formatarMoeda(g.valor)}</span>
          </span>
          <Barra fracao={g.valor / maior} />
        </li>
      ))}
    </ul>
  )
}
