import { Sparkles } from 'lucide-react'
import type { Painel } from '../import'
import { textoDoDestaque } from './painel'

type Props = { painel: Painel }

/** O mês numa frase. Os números dela já estão no alto da Visão geral e em Principais categorias. */
export function Destaque({ painel }: Props) {
  const { titulo, frase } = textoDoDestaque(painel)

  return (
    <section aria-label="Destaque do mês" className="flex items-center gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:px-6">
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-primaria-suave text-primaria">
        <Sparkles className="size-5" />
      </span>
      <div className="flex min-w-0 flex-col">
        <h3 className="font-semibold">{titulo}</h3>
        <p className="text-texto-suave">{frase}</p>
      </div>
    </section>
  )
}
