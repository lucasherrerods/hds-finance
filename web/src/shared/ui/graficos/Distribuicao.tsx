import { motion } from 'motion/react'
import { corDaSerie } from './cores'

type Parte = { rotulo: string; valor: number }

type Props = { partes: Parte[]; rotulo: string; formatar: (valor: number) => string; maximo?: number }

/** Uma barra dividida pelo peso de cada parte, com a lista escrita embaixo. Partes além do máximo somam em "Outros". */
export function Distribuicao({ partes, rotulo, formatar, maximo = 5 }: Props) {
  const positivas = partes.filter((p) => p.valor > 0)
  const visiveis = positivas.slice(0, maximo)
  const resto = positivas.slice(maximo).reduce((s, p) => s + p.valor, 0)
  const todas = resto > 0 ? [...visiveis, { rotulo: 'Outros', valor: resto }] : visiveis
  const total = todas.reduce((s, p) => s + p.valor, 0)
  if (!total) return null

  return (
    <div role="group" aria-label={rotulo} className="flex flex-col gap-4">
      <div aria-hidden className="flex h-3 gap-1 overflow-hidden rounded-full">
        {todas.map((p, i) => (
          <motion.span
            key={p.rotulo}
            className="h-full rounded-full"
            style={{ background: corDaSerie(i) }}
            initial={{ flexGrow: 0 }}
            animate={{ flexGrow: p.valor / total }}
            transition={{ duration: 0.6, ease: 'easeOut', delay: i * 0.04 }}
          />
        ))}
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {todas.map((p, i) => (
          <li key={p.rotulo} className="flex items-center gap-2">
            <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: corDaSerie(i) }} />
            <span className="min-w-0 flex-1 break-words">{p.rotulo}</span>
            <span className="text-sm text-texto-suave tabular-nums">{Math.round((p.valor / total) * 100)}%</span>
            <span className="font-semibold tabular-nums">{formatar(p.valor)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
