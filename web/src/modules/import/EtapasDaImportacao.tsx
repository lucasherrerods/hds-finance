import { Check } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'

/** Quando cada etapa aparece. A api responde de uma vez; as etapas só mostram que o trabalho anda. */
const etapas = [
  { rotulo: 'Lendo o arquivo', aos: 0 },
  { rotulo: 'Separando as transações', aos: 1200 },
  { rotulo: 'Montando o resumo', aos: 3000 },
]

export function EtapasDaImportacao() {
  const [atual, setAtual] = useState(0)

  useEffect(() => {
    const relogios = etapas.slice(1).map((e, i) => setTimeout(() => setAtual(i + 1), e.aos))
    return () => relogios.forEach(clearTimeout)
  }, [])

  return (
    <ol aria-label="Andamento" aria-live="polite" className="flex flex-col gap-3 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
      {etapas.map((etapa, i) => {
        const feita = i < atual
        const agora = i === atual
        return (
          <motion.li
            key={etapa.rotulo}
            aria-current={agora ? 'step' : undefined}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: i <= atual ? 1 : 0.45, x: 0 }}
            transition={{ duration: 0.3, delay: i * 0.05 }}
            className="flex items-center gap-3"
          >
            <span
              className={`relative grid size-7 shrink-0 place-items-center rounded-full border ${
                feita ? 'border-primaria bg-primaria text-primaria-texto' : agora ? 'border-primaria text-primaria' : 'border-borda'
              }`}
            >
              {feita && <Check aria-hidden className="size-4" />}
              {agora && <span aria-hidden className="size-2.5 animate-pulse rounded-full bg-primaria motion-reduce:animate-none" />}
            </span>
            <span className={agora ? 'font-medium' : 'text-texto-suave'}>
              {etapa.rotulo}
              {agora && '…'}
            </span>
          </motion.li>
        )
      })}
    </ol>
  )
}
