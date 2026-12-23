import { motion } from 'motion/react'
import { useEffect, useId, useRef, type KeyboardEvent } from 'react'

type Aba = { chave: string; rotulo: string; /** O texto no celular, quando o inteiro não cabe. */ rotuloCurto?: string }

type Props = {
  rotulo: string
  abas: Aba[]
  selecionada: string
  aoSelecionar: (chave: string) => void
  idDoPainel: string
}

/** Uma faixa só, com a aba ativa preenchida; no celular, as abas dividem a largura. Lista de abas acessível: setas e Home/End mudam de aba, e o indicador desliza até a aba ativa. */
export function Abas({ rotulo, abas, selecionada, aoSelecionar, idDoPainel }: Props) {
  const idDoIndicador = useId()
  const botoes = useRef<(HTMLButtonElement | null)[]>([])

  // Com muitos anos a faixa rola: a aba escolhida não pode ficar cortada na borda.
  const indiceDaAtiva = abas.findIndex((a) => a.chave === selecionada)
  useEffect(() => {
    const botao = botoes.current[indiceDaAtiva]
    const faixa = botao?.parentElement
    if (!botao || !faixa || faixa.scrollWidth <= faixa.clientWidth) return
    faixa.scrollTo({ left: botao.offsetLeft - (faixa.clientWidth - botao.offsetWidth) / 2, behavior: 'smooth' })
  }, [indiceDaAtiva])

  function aoTeclar(evento: KeyboardEvent, indice: number) {
    const destinos: Record<string, number> = {
      ArrowRight: (indice + 1) % abas.length,
      ArrowLeft: (indice - 1 + abas.length) % abas.length,
      Home: 0,
      End: abas.length - 1,
    }
    const destino = destinos[evento.key]
    if (destino === undefined) return
    evento.preventDefault()
    aoSelecionar(abas[destino].chave)
    botoes.current[destino]?.focus()
  }

  return (
    <div role="tablist" aria-label={rotulo} className="relative flex w-full overflow-x-auto rounded-full border border-borda bg-superficie p-1 [scrollbar-width:none] sm:w-fit sm:max-w-full">
      {abas.map((aba, indice) => {
        const ativa = aba.chave === selecionada
        return (
          <button
            key={aba.chave}
            ref={(botao) => {
              botoes.current[indice] = botao
            }}
            type="button"
            role="tab"
            aria-selected={ativa}
            aria-label={aba.rotuloCurto && aba.rotulo}
            aria-controls={idDoPainel}
            tabIndex={ativa ? 0 : -1}
            onClick={() => aoSelecionar(aba.chave)}
            onKeyDown={(evento) => aoTeclar(evento, indice)}
            className={`relative min-h-10 flex-1 rounded-full px-3 text-sm font-medium whitespace-nowrap transition-colors sm:flex-none sm:px-6 ${
              ativa ? 'text-primaria-texto' : 'text-texto-suave hover:text-texto'
            }`}
          >
            {ativa && (
              <motion.span
                layoutId={idDoIndicador}
                aria-hidden
                className="absolute inset-0 rounded-full bg-primaria"
                transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              />
            )}
            <span className="relative">
              {aba.rotuloCurto && <span className="sm:hidden">{aba.rotuloCurto}</span>}
              <span className={aba.rotuloCurto ? 'hidden sm:inline' : ''}>{aba.rotulo}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
