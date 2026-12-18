import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { motion } from 'motion/react'

export type ItemDoRanking = { rotulo: string; valor: number; detalhe?: string }

type Props = {
  itens: ItemDoRanking[]
  rotulo: string
  formatar: (valor: number) => string
  /** Diz se subir é boa notícia: decide a cor. A seta e o sinal escrito aparecem sempre. */
  subirEBom?: boolean
}

/** Itens com valor positivo ou negativo, cada um com uma barra do tamanho dele perto do maior. */
export function Ranking({ itens, rotulo, formatar, subirEBom = true }: Props) {
  const maior = Math.max(...itens.map((i) => Math.abs(i.valor)), 0)
  if (!maior) return null

  return (
    <ol aria-label={rotulo} className="flex flex-col gap-4">
      {itens.map((item, i) => {
        const subiu = item.valor > 0
        const cor = subiu === subirEBom ? 'text-entrada' : 'text-saida'
        const Seta = subiu ? ArrowUpRight : ArrowDownRight
        return (
          <li key={item.rotulo} className="flex flex-col gap-2">
            <div className="flex items-start gap-2">
              <span className="min-w-0 flex-1 break-words">
                {item.rotulo}
                {item.detalhe && <span className="block text-sm text-texto-suave">{item.detalhe}</span>}
              </span>
              <span className={`flex shrink-0 items-center gap-1 font-semibold tabular-nums ${cor}`}>
                <Seta aria-hidden className="size-4" />
                {subiu ? '+' : '−'}
                {formatar(Math.abs(item.valor))}
              </span>
            </div>
            <span aria-hidden className="h-2 overflow-hidden rounded-full bg-fundo">
              <motion.span
                className={`block h-full rounded-full bg-current ${cor}`}
                initial={{ width: 0 }}
                animate={{ width: `${Math.max((Math.abs(item.valor) / maior) * 100, 2)}%` }}
                transition={{ duration: 0.6, ease: 'easeOut', delay: i * 0.05 }}
              />
            </span>
          </li>
        )
      })}
    </ol>
  )
}
