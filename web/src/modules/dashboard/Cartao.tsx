import type { ReactNode } from 'react'

type Props = { titulo: string; children: ReactNode; className?: string }

/** Cartão do painel: título em caixa alta discreto e conteúdo. */
export function Cartao({ titulo, children, className = '' }: Props) {
  return (
    <section aria-label={titulo} className={`flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 transition-colors sm:p-6 hover:border-primaria/40 ${className}`}>
      <h3 className="text-sm font-medium tracking-wider text-texto-suave uppercase">{titulo}</h3>
      {children}
    </section>
  )
}
