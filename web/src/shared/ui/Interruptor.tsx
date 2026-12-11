import type { ReactNode } from 'react'

type InterruptorProps = { ligado: boolean; aoMudar: (ligado: boolean) => void; className?: string } & (
  | { children: ReactNode; rotulo?: never }
  | { rotulo: string; children?: never }
)

/** Liga e desliga com um toque. Sem texto ao lado, o rótulo diz o que ele liga. */
export function Interruptor({ ligado, aoMudar, rotulo, className = '', children }: InterruptorProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      onClick={() => aoMudar(!ligado)}
      className={`flex h-10 shrink-0 items-center gap-2 rounded-full px-2 text-texto-suave transition-colors hover:text-texto ${className}`}
    >
      <span aria-hidden className={`flex h-6 w-10 items-center rounded-full p-1 transition-colors ${ligado ? 'bg-primaria' : 'bg-borda'}`}>
        <span className={`size-4 rounded-full bg-superficie transition-transform ${ligado ? 'translate-x-4' : ''}`} />
      </span>
      {children}
    </button>
  )
}
