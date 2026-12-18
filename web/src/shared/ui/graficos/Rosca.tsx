import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { corDaSerie } from './cores'

type Fatia = { rotulo: string; valor: number; cor?: string }

type Props = { fatias: Fatia[]; centro?: ReactNode; className?: string }

const RAIO = 36
const VOLTA = 2 * Math.PI * RAIO

/** Anel em SVG: cada fatia é um arco do tamanho dela. Decorativa: os valores vêm escritos ao lado ou no `centro`. */
export function Rosca({ fatias, centro, className = 'size-24' }: Props) {
  const total = fatias.reduce((s, f) => s + Math.max(f.valor, 0), 0)
  const partes = fatias.map((f) => (total > 0 ? (Math.max(f.valor, 0) / total) * VOLTA : 0))
  const inicios = partes.map((_, i) => partes.slice(0, i).reduce((s, p) => s + p, 0))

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
              strokeDasharray={`${partes[i]} ${VOLTA - partes[i]}`}
              initial={{ strokeDashoffset: VOLTA, opacity: 0 }}
              animate={{ strokeDashoffset: -inicios[i], opacity: 1 }}
              transition={{ duration: 0.6, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
            />
          ))}
      </svg>
      {centro && <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">{centro}</span>}
    </div>
  )
}
