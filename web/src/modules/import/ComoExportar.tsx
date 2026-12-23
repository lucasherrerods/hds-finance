import { Download, FileText, FileUp, Pause, Play } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { IconeDoBanco, nomeDoBanco, type NomeDoBanco } from '../../shared'

const BANCOS: { banco: NomeDoBanco; formatos: string[] }[] = [
  { banco: 'Inter', formatos: ['OFX', 'CSV'] },
  { banco: 'Nubank', formatos: ['CSV'] },
  { banco: 'BancoDoBrasil', formatos: ['CSV'] },
  { banco: 'Santander', formatos: ['CSV'] },
  { banco: 'Itau', formatos: ['PDF'] },
]

const TEMPO_DO_PASSO = 3000
const SUAVE = [0.22, 1, 0.36, 1] as const

/**
 * Como tirar o extrato do banco, numa animação em loop com telas fictícias.
 * As telas são genéricas de propósito: mostram o caminho, não imitam o app de nenhum banco.
 */
export function ComoExportar() {
  const semMovimento = useReducedMotion()
  const [escolhido, setEscolhido] = useState(0)
  const [passo, setPasso] = useState(0)
  const [pausada, setPausada] = useState(false)
  const { banco, formatos } = BANCOS[escolhido]
  const parada = pausada || Boolean(semMovimento)
  const passos = ['Abra o extrato da conta', `Exporte em ${formatos.join(' ou ')}`, 'Solte o arquivo nesta página']

  useEffect(() => {
    if (parada) return
    const espera = setTimeout(() => setPasso((p) => (p + 1) % 3), TEMPO_DO_PASSO)
    return () => clearTimeout(espera)
  }, [passo, escolhido, parada])

  function escolherBanco(indice: number) {
    setEscolhido(indice)
    setPasso(0)
  }

  function irPara(indice: number) {
    setPasso(indice)
    setPausada(true)
  }

  return (
    <section aria-label="Como exportar o extrato" className="flex flex-col gap-4 rounded-3xl border border-borda bg-superficie p-4 sm:p-6">
      <div role="group" aria-label="Banco" className="flex justify-between gap-2 sm:justify-start">
        {BANCOS.map(({ banco: b }, i) => (
          <button
            key={b}
            type="button"
            aria-label={nomeDoBanco(b)}
            title={nomeDoBanco(b)}
            aria-pressed={i === escolhido}
            onClick={() => escolherBanco(i)}
            className={`rounded-2xl border-2 p-0.5 transition ${i === escolhido ? 'border-primaria' : 'border-transparent opacity-50 hover:opacity-100'}`}
          >
            <IconeDoBanco banco={b} />
          </button>
        ))}
      </div>

      <div className="relative h-60 overflow-hidden rounded-2xl bg-fundo">
        <div aria-hidden className="absolute inset-x-0 top-6 bottom-0 mx-auto w-56 overflow-hidden rounded-t-[2rem] border-4 border-b-0 border-borda bg-superficie">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${banco}-${passo === 2 ? 'pagina' : 'banco'}`}
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              {passo === 2 ? <TelaDeEnvio formato={formatos[0]} /> : <TelaDoBanco banco={banco} formatos={formatos} exportando={passo === 1} />}
            </motion.div>
          </AnimatePresence>
        </div>
        {!semMovimento && (
          <button
            type="button"
            aria-label={pausada ? 'Continuar animação' : 'Pausar animação'}
            onClick={() => setPausada((p) => !p)}
            className="absolute right-2 bottom-2 grid size-10 place-items-center rounded-full border border-borda bg-superficie text-texto-suave transition-colors hover:text-texto"
          >
            {pausada ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
          </button>
        )}
      </div>

      <ol className="grid grid-cols-3 gap-2">
        {passos.map((texto, i) => (
          <li key={i}>
            <button
              type="button"
              aria-current={i === passo ? 'step' : undefined}
              onClick={() => irPara(i)}
              className={`flex h-full w-full flex-col gap-2 text-left text-sm transition-colors ${i === passo ? 'font-medium text-texto' : 'text-texto-suave hover:text-texto'}`}
            >
              <span aria-hidden className={`h-1 w-full rounded-full transition-colors ${i === passo ? 'bg-primaria' : 'bg-borda'}`} />
              <span>
                {i + 1}. {texto}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** O toque do dedo: um círculo que aparece e aperta. */
function Toque() {
  return (
    <motion.span
      className="absolute inset-0 m-auto size-9 rounded-full border-2 border-primaria bg-primaria/30"
      initial={{ opacity: 0, scale: 1.8 }}
      animate={{ opacity: [0, 1, 1, 0], scale: [1.8, 1, 0.8, 1.3] }}
      transition={{ duration: 1.2, delay: 1.3, times: [0, 0.4, 0.6, 1] }}
    />
  )
}

function TelaDoBanco({ banco, formatos, exportando }: { banco: NomeDoBanco; formatos: string[]; exportando: boolean }) {
  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <div className="flex items-center gap-2">
        <IconeDoBanco banco={banco} pequeno />
        <span className="text-sm font-semibold">Extrato</span>
        <span className="relative ml-auto grid size-8 place-items-center rounded-full bg-primaria-suave text-primaria">
          <Download className="size-4" />
          {!exportando && <Toque />}
        </span>
      </div>
      {['w-24', 'w-16', 'w-20', 'w-14'].map((largura, i) => (
        <div key={largura} className="flex items-center gap-2">
          <span className="size-6 rounded-full bg-borda" />
          <span className={`h-2 rounded-full bg-borda ${largura}`} />
          <span className={`ml-auto h-2 w-8 rounded-full ${i === 1 ? 'bg-entrada' : 'bg-borda'}`} />
        </div>
      ))}
      <AnimatePresence>
        {exportando && (
          <motion.div
            className="absolute inset-x-0 bottom-0 flex h-44 flex-col gap-3 rounded-t-2xl border-t border-borda bg-fundo p-4"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: SUAVE }}
          >
            <span className="text-sm font-semibold">Exportar extrato</span>
            {formatos.map((formato, i) => (
              <span key={formato} className="relative flex items-center gap-2 rounded-xl border border-borda bg-superficie px-3 py-2 text-sm">
                <FileText className="size-4 text-primaria" />
                {formato}
                {i === 0 && <Toque />}
              </span>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function TelaDeEnvio({ formato }: { formato: string }) {
  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <span className="text-sm font-semibold">hds finance</span>
      <motion.div
        className="relative grid h-36 place-items-center rounded-2xl border-2 border-dashed border-borda text-texto-suave"
        animate={{ borderColor: ['var(--color-borda)', 'var(--color-primaria)'] }}
        transition={{ delay: 1, duration: 0.4 }}
      >
        <motion.span animate={{ opacity: [1, 0] }} transition={{ delay: 0.7, duration: 0.3 }}>
          <FileUp className="size-7" />
        </motion.span>
        <motion.span
          className="absolute flex flex-col items-center gap-1 rounded-xl border border-primaria bg-primaria-suave px-4 py-3 text-xs font-semibold text-primaria"
          initial={{ y: -130, rotate: -10, opacity: 0 }}
          animate={{ y: 0, rotate: 0, opacity: 1 }}
          transition={{ delay: 0.3, duration: 0.9, ease: SUAVE }}
        >
          <FileText className="size-6" />
          extrato.{formato.toLowerCase()}
        </motion.span>
      </motion.div>
    </div>
  )
}
