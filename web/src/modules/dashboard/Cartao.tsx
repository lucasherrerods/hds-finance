import type { ReactNode } from 'react'

type Props = { titulo: string; children: ReactNode; className?: string }

/** Cartão do painel: título em caixa alta discreto e conteúdo. */
export function Cartao({ titulo, children, className = '' }: Props) {
  return (
    <section aria-label={titulo} className={`flex flex-col gap-4 rounded-2xl bg-superficie p-4 sm:p-6 ${className}`}>
      <h3 className="titulo-do-cartao">{titulo}</h3>
      {children}
    </section>
  )
}
