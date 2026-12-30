import { Check, ChevronDown } from 'lucide-react'
import { motion } from 'motion/react'
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { semAcento } from '../format/semAcento'
import { temPopover, useListaFlutuante } from './useListaFlutuante'

export type OpcaoDoSeletor = { valor: string; rotulo: string; /** O título sob o qual ela aparece; as de um grupo vêm juntas. */ grupo?: string }

type Props = {
  /** O nome do campo para o leitor de tela, e o título da lista. */
  rotulo: string
  valor: string
  opcoes: OpcaoDoSeletor[]
  aoMudar: (valor: string) => void
  /** O texto do botão enquanto nada foi escolhido. */
  dica?: string
  className?: string
}

const ALTURA = 320

/** A lista de escolha do site. O foco fica no botão: setas, Home, End e letras andam pelas opções, Enter escolhe e Esc fecha. */
export function Seletor({ rotulo, valor, opcoes, aoMudar, dica = 'Escolha', className = '' }: Props) {
  const [aberto, setAberto] = useState(false)
  const [ativa, setAtiva] = useState(0)
  const digitado = useRef({ texto: '', em: 0 })
  const id = useId()
  const fechar = useCallback(() => setAberto(false), [])
  const { caixa, botao, painel, posicao } = useListaFlutuante({ aberto, aoFechar: fechar, altura: ALTURA })
  const escolhida = opcoes.findIndex((o) => o.valor === valor)

  useEffect(() => {
    if (aberto) document.getElementById(`${id}-${ativa}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [aberto, ativa, id])

  const abrir = () => {
    setAtiva(Math.max(0, escolhida))
    setAberto(true)
  }

  const escolher = (indice: number) => {
    setAberto(false)
    const opcao = opcoes[indice]
    if (opcao && opcao.valor !== valor) aoMudar(opcao.valor)
  }

  const procurar = (letra: string) => {
    const agora = Date.now()
    const texto = agora - digitado.current.em < 700 ? digitado.current.texto + letra : letra
    digitado.current = { texto, em: agora }
    const inicio = aberto ? ativa + (texto.length === 1 ? 1 : 0) : 0
    const passo = opcoes.findIndex((_, i) => semAcento(opcoes[(inicio + i) % opcoes.length].rotulo).startsWith(semAcento(texto)))
    if (passo >= 0) setAtiva((inicio + passo) % opcoes.length)
    setAberto(true)
  }

  const teclado = (e: KeyboardEvent) => {
    const destinos: Record<string, number> = { ArrowDown: Math.min(ativa + 1, opcoes.length - 1), ArrowUp: Math.max(ativa - 1, 0), Home: 0, End: opcoes.length - 1 }
    const digitando = Date.now() - digitado.current.em < 700
    if (e.key === 'Tab') return setAberto(false)
    if (e.key === 'Escape') {
      if (!aberto) return
      // Fecha só a lista, não o diálogo em volta.
      e.stopPropagation()
      setAberto(false)
    } else if (e.key in destinos) {
      if (aberto) setAtiva(destinos[e.key])
      else abrir()
    } else if (e.key === 'Enter' || (e.key === ' ' && !(aberto && digitando))) {
      if (aberto) escolher(ativa)
      else abrir()
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      procurar(e.key)
    } else return
    e.preventDefault()
  }

  return (
    <div ref={caixa} className={`relative max-w-full text-left ${className}`}>
      <button
        ref={botao}
        type="button"
        role="combobox"
        aria-label={rotulo}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-controls={aberto ? `${id}-lista` : undefined}
        aria-activedescendant={aberto ? `${id}-${ativa}` : undefined}
        onClick={() => (aberto ? setAberto(false) : abrir())}
        onKeyDown={teclado}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-full border border-borda bg-fundo px-4 transition-colors outline-none hover:border-primaria/40 focus-visible:border-primaria focus-visible:ring-2 focus-visible:ring-primaria/30"
      >
        <span className={`truncate ${escolhida < 0 ? 'text-texto-suave' : ''}`}>{opcoes[escolhida]?.rotulo ?? dica}</span>
        <ChevronDown aria-hidden className={`size-4 shrink-0 opacity-70 transition-transform ${aberto ? 'rotate-180' : ''}`} />
      </button>

      {aberto && (
        <motion.div
          ref={painel}
          popover={temPopover ? 'manual' : undefined}
          style={posicao}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="z-40 m-0 overflow-y-auto overscroll-contain rounded-2xl border border-borda bg-superficie p-1 text-texto"
        >
          <span aria-hidden className="block px-3 py-1.5 text-sm text-texto-suave">
            {rotulo}
          </span>
          <div id={`${id}-lista`} role="listbox" aria-label={rotulo}>
            {opcoes.map((o, i) => (
              <div key={o.valor} role="presentation">
                {o.grupo && o.grupo !== opcoes[i - 1]?.grupo && (
                  <span aria-hidden className="block px-3 pt-3 pb-1 text-sm text-texto-suave">
                    {o.grupo}
                  </span>
                )}
                <div
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === escolhida}
                  onPointerMove={() => setAtiva(i)}
                  onClick={() => escolher(i)}
                  className={`flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 ${i === ativa ? 'bg-fundo' : ''} ${i === escolhida ? 'font-medium' : ''}`}
                >
                  {o.rotulo}
                  {i === escolhida && <Check aria-hidden className="size-4 shrink-0 text-primaria" />}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  )
}
