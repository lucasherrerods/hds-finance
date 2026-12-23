import { Sparkles } from 'lucide-react'
import type { Painel } from '../import'
import { textoDoDestaque } from './painel'

/** O mês numa frase, dentro do topo da Visão geral. */
export function Destaque({ painel }: { painel: Painel }) {
  const { titulo, frase } = textoDoDestaque(painel)

  return (
    <section aria-label="Destaque do mês" className="flex items-start gap-3 rounded-2xl bg-superficie p-4">
      <Sparkles aria-hidden className="mt-0.5 size-5 shrink-0" />
      <p className="min-w-0 text-sm text-texto-suave sm:text-base">
        <span className="font-semibold text-texto">{titulo}</span> {frase}
      </p>
    </section>
  )
}
