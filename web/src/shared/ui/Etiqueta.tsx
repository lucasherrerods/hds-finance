import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

const tons = {
  bom: 'bg-entrada/12 text-entrada',
  atencao: 'bg-atencao/12 text-atencao',
  ruim: 'bg-saida/12 text-saida',
  destaque: 'bg-primaria/12 text-primaria',
  neutro: 'bg-texto-suave/12 text-texto-suave',
}

type Props = { tom?: keyof typeof tons; icone?: LucideIcon; /** Para o leitor de tela, quando o ícone diz algo que o texto não diz. */ rotuloDoIcone?: string; children: ReactNode }

/** Situação em poucas palavras, com fundo suave da mesma cor. A cor só reforça: o texto diz tudo. */
export function Etiqueta({ tom = 'neutro', icone: Icone, rotuloDoIcone, children }: Props) {
  return (
    <span className={`inline-flex w-fit shrink-0 items-center gap-1 rounded-lg px-2 py-0.5 text-sm font-medium whitespace-nowrap tabular-nums ${tons[tom]}`}>
      {Icone && <Icone {...(rotuloDoIcone ? { role: 'img', 'aria-label': rotuloDoIcone } : { 'aria-hidden': true })} className="size-3.5 shrink-0" />}
      {children}
    </span>
  )
}
