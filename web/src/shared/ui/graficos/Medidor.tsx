import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Dinheiro } from '../Dinheiro'

type Props = {
  /** De 0 a 100; fora disso, o arco fica vazio ou cheio. Nulo mostra o arco vazio. */
  valor: number | null
  rotulo: string
  centro: string
  detalhe?: ReactNode
  /** Classe de cor do arco: `text-entrada`, `text-saida` ou `text-primaria`. */
  cor?: string
}

const RAIO = 40
const COMPRIMENTO = Math.PI * RAIO

/** Meia-lua de 0 a 100, com o número escrito no meio. */
export function Medidor({ valor, rotulo, centro, detalhe, cor = 'text-primaria' }: Props) {
  const fracao = Math.min(Math.max((valor ?? 0) / 100, 0), 1)
  const arco = `M ${50 - RAIO} 50 A ${RAIO} ${RAIO} 0 0 1 ${50 + RAIO} 50`

  return (
    <figure role="group" aria-label={`${rotulo}: ${centro}`} className="flex flex-col items-center gap-2">
      <div className="relative w-full max-w-56">
        <svg aria-hidden viewBox="0 0 100 56" className="w-full">
          <path d={arco} fill="none" stroke="var(--color-fundo)" strokeWidth={10} strokeLinecap="round" />
          <motion.path
            d={arco}
            fill="none"
            stroke="currentColor"
            strokeWidth={10}
            strokeLinecap="round"
            className={cor}
            strokeDasharray={COMPRIMENTO}
            initial={{ strokeDashoffset: COMPRIMENTO }}
            animate={{ strokeDashoffset: COMPRIMENTO * (1 - fracao) }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>
        <span className="absolute inset-x-0 bottom-0 text-center text-2xl font-bold tracking-tight tabular-nums"><Dinheiro>{centro}</Dinheiro></span>
      </div>
      <figcaption className="text-center text-sm text-texto-suave">
        {rotulo}
        {detalhe && <span className="block">{detalhe}</span>}
      </figcaption>
    </figure>
  )
}
