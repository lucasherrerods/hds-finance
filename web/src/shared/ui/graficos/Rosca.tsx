import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { corDaSerie } from './cores'

type Fatia = { rotulo: string; valor: number; cor?: string }

type Props = {
  fatias: Fatia[]
  centro?: ReactNode
  className?: string
  /** O rótulo da fatia em destaque; as outras apagam. */
  emFoco?: string
  /** Com ele, as fatias ganham um respiro entre si e avisam quando o ponteiro entra e sai. */
  aoFocar?: (rotulo: string | null) => void
}

const RESPIRO = 1

const RAIO = 36
const VOLTA = 2 * Math.PI * RAIO

/** Anel em SVG: cada fatia é um arco do tamanho dela. Decorativa: os valores vêm escritos ao lado ou no `centro`. */
export function Rosca({ fatias, centro, className = 'size-24', emFoco, aoFocar }: Props) {
  const total = fatias.reduce((s, f) => s + Math.max(f.valor, 0), 0)
  const partes = fatias.map((f) => (total > 0 ? (Math.max(f.valor, 0) / total) * VOLTA : 0))
  const inicios = partes.map((_, i) => partes.slice(0, i).reduce((s, p) => s + p, 0))

  // Fatia menor que o respiro ainda aparece.
  const desenhadas = partes.map((p) => (aoFocar && fatias.length > 1 ? Math.max(p - RESPIRO, Math.min(p, 0.5)) : p))

  return (
    <div className={`relative shrink-0 ${className}`}>
      <svg viewBox="0 0 96 96" className="size-full -rotate-90" aria-hidden>
        <circle cx="48" cy="48" r={RAIO} fill="none" stroke="var(--color-fundo)" strokeWidth="12" />
        {total > 0 &&
          fatias.map((f, i) => (
            <motion.circle
              key={f.rotulo}
              cx="48"
              cy="48"
              r={RAIO}
              fill="none"
              stroke={f.cor ?? corDaSerie(i)}
              strokeWidth="12"
              strokeDasharray={`${desenhadas[i]} ${VOLTA - desenhadas[i]}`}
              onPointerEnter={aoFocar && (() => aoFocar(f.rotulo))}
              onPointerLeave={aoFocar && (() => aoFocar(null))}
              initial={{ strokeDashoffset: VOLTA, opacity: 0 }}
              animate={{ strokeDashoffset: -inicios[i], opacity: emFoco !== undefined && emFoco !== f.rotulo ? 0.3 : 1 }}
              transition={{ duration: 0.6, delay: i * 0.04, opacity: { duration: 0.2 }, ease: [0.22, 1, 0.36, 1] }}
            />
          ))}
      </svg>
      {centro && <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">{centro}</span>}
    </div>
  )
}
