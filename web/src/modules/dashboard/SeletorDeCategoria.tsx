import { Check, ChevronsUpDown, Search, Sparkles, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useId, useState, type KeyboardEvent } from 'react'
import { semAcento, temPopover, useListaFlutuante, useTelaPequena } from '../../shared'
import { IconeDaCategoria } from './IconeDaCategoria'

export type GrupoDoSeletor = { nome: string; categorias: string[] }

type Props = {
  rotulo: string
  valor: string
  grupoDoValor?: string
  /** As categorias sem grupo vêm primeiro, como "Suas categorias". */
  soltas: string[]
  grupos: GrupoDoSeletor[]
  aoEscolher: (categoria: string) => void
}

const SUAS = 'Suas categorias'
const LARGURA = 288
const ALTURA = 340

/** Lista com busca e grupos. Neutra: a cor das categorias fica só na aba Categorias. */
export function SeletorDeCategoria({ rotulo, valor, grupoDoValor, soltas, grupos, aoEscolher }: Props) {
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const idDaLista = useId()
  const pequena = useTelaPequena()
  const fechar = useCallback(() => setAberto(false), [])
  const { caixa, botao, painel, posicao } = useListaFlutuante({ aberto, aoFechar: fechar, altura: ALTURA, largura: LARGURA, alinhar: 'direita', cobreATela: pequena })

  const termo = semAcento(busca.trim())
  const todos = [...(soltas.length > 0 ? [{ nome: SUAS, categorias: soltas }] : []), ...grupos]
    .map((g) => ({ ...g, categorias: g.categorias.filter((c) => semAcento(c).includes(termo)) }))
    .filter((g) => g.categorias.length > 0)

  const escolher = (categoria: string) => {
    setAberto(false)
    setBusca('')
    if (categoria !== valor) aoEscolher(categoria)
  }

  // O Esc fecha só a lista, não o diálogo em volta.
  const teclado = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && aberto) {
      e.preventDefault()
      e.stopPropagation()
      setAberto(false)
    }
  }

  return (
    <div ref={caixa} onKeyDown={teclado} className="relative inline-block max-w-full text-left">
      <button
        ref={botao}
        type="button"
        aria-label={rotulo}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-controls={aberto ? idDaLista : undefined}
        onClick={() => setAberto(!aberto)}
        className="flex h-10 max-w-full items-center gap-2 rounded-xl border border-borda bg-fundo px-3 text-sm font-medium transition-colors outline-none hover:border-primaria/40 focus-visible:border-primaria focus-visible:ring-2 focus-visible:ring-primaria/30"
      >
        <IconeDaCategoria categoria={valor} grupo={grupoDoValor} className="size-4 shrink-0 opacity-70" />
        <span className="truncate">{valor}</span>
        <ChevronsUpDown aria-hidden className="size-4 shrink-0 opacity-60" />
      </button>

      <AnimatePresence>
        {aberto && (
          <motion.div
            ref={painel}
            popover={temPopover ? 'manual' : undefined}
            style={posicao}
            initial={pequena ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            animate={pequena ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={pequena ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className={
              pequena
                ? 'm-0 flex flex-col justify-end overflow-hidden border-0 bg-fundo/70 p-0 text-texto backdrop-blur-sm'
                : 'm-0 flex origin-top-right flex-col overflow-hidden rounded-xl border border-borda bg-superficie p-0 text-texto'
            }
          >
            {pequena && <button type="button" aria-label="Fechar a lista" tabIndex={-1} onClick={() => setAberto(false)} className="min-h-12 flex-1" />}
            <motion.div
              initial={pequena ? { y: 24 } : false}
              animate={{ y: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className={
                pequena
                  ? 'flex max-h-[80%] min-h-0 flex-col overflow-hidden rounded-t-2xl border-t border-borda bg-superficie pb-[env(safe-area-inset-bottom)]'
                  : 'flex min-h-0 flex-1 flex-col'
              }
            >
              {pequena && (
                <div className="flex items-center justify-between gap-4 px-4 pt-4">
                  <span className="font-semibold">Escolher categoria</span>
                  <button type="button" aria-label="Fechar" onClick={() => setAberto(false)} className="grid size-10 place-items-center rounded-full bg-fundo">
                    <X aria-hidden className="size-4" />
                  </button>
                </div>
              )}
              <label className={`relative ${pequena ? 'm-4 mb-2 rounded-xl border border-borda bg-fundo' : 'border-b border-borda'}`}>
                <span className="sr-only">Buscar categoria</span>
                <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 opacity-60" />
                <input
                  type="search"
                  // No celular o teclado só abre quando a pessoa toca na busca: assim a lista aparece inteira primeiro.
                  autoFocus={!pequena}
                  placeholder="Buscar categoria…"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className={`w-full bg-transparent pr-3 pl-9 outline-none placeholder:text-texto-suave ${pequena ? 'h-12 text-base' : 'h-11 text-sm'}`}
                />
              </label>
              <div id={idDaLista} role="listbox" aria-label={rotulo} className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${pequena ? 'px-2 pb-4' : 'p-1'}`}>
                {todos.length === 0 && <p className="px-3 py-4 text-center text-sm text-texto-suave">Nenhuma categoria encontrada.</p>}
                {todos.map((g) => (
                  <div key={g.nome} role="group" aria-label={g.nome} className="flex flex-col py-1">
                    <span aria-hidden className={`flex items-center gap-2 px-2 py-1 text-texto-suave ${pequena ? 'text-sm' : 'text-xs'}`}>
                      {g.nome === SUAS ? <Sparkles className="size-3.5 opacity-70" /> : <IconeDaCategoria categoria={g.categorias[0]} grupo={g.nome} className="size-3.5 opacity-70" />}
                      {g.nome}
                    </span>
                    {g.categorias.map((c) => (
                      <button
                        key={c}
                        type="button"
                        role="option"
                        aria-selected={c === valor}
                        onClick={() => escolher(c)}
                        className={`flex items-center justify-between gap-2 rounded-lg px-3 text-left transition-colors hover:bg-fundo ${pequena ? 'min-h-12 text-base' : 'py-2 text-sm'} ${c === valor ? 'bg-fundo font-medium' : ''}`}
                      >
                        {c}
                        {c === valor && <Check aria-hidden className="size-4 shrink-0 text-primaria" />}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
