import { X } from 'lucide-react'
import { motion, useDragControls, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTelaPequena } from './useTelaPequena'

const larguras = { lg: 'sm:max-w-lg', xl: 'sm:max-w-xl', '2xl': 'sm:max-w-2xl', '4xl': 'sm:max-w-4xl' }

type Props = {
  rotulo: string
  aoFechar: () => void
  cabecalho: ReactNode
  children: ReactNode
  /** Do sm em diante; no celular ocupa a largura toda. */
  largura?: keyof typeof larguras
  /** "centro" fica no meio da tela do sm em diante, e no celular é folha; "lado" é um painel preso na direita. */
  formato?: 'folha' | 'centro' | 'lado'
  /** A largura toda e quase a altura da janela, para o que é quase uma tela; quem está dentro cuida da própria rolagem. */
  alta?: boolean
}

const movimentos = {
  folha: { fechado: { y: '100%' }, aberto: { y: 0 } },
  centro: { fechado: { opacity: 0, y: 64 }, aberto: { opacity: 1, y: 0 } },
  lado: { fechado: { opacity: 0, x: 48 }, aberto: { opacity: 1, x: 0 } },
}

const moldes = {
  folha: 'mx-auto mt-auto mb-0 w-full max-h-[90dvh] rounded-t-2xl border-t sm:border-x',
  centro: 'mx-auto mt-auto mb-0 w-full max-h-[90dvh] rounded-t-2xl border-t sm:m-auto sm:max-h-[85dvh] sm:rounded-2xl sm:border',
  lado: 'fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full border-l',
}

const alturas = { folha: 'max-h-[90dvh]', centro: 'max-h-[90dvh] sm:max-h-[85dvh]', lado: 'h-full' }

const ARRASTO_QUE_FECHA = 96
const VELOCIDADE_QUE_FECHA = 500

/** O modal do site: uma folha que sobe presa na borda de baixo, a não ser que o formato diga outra coisa. Esc, o botão, o clique fora e arrastar a alça fecham. */
export function Dialogo({ rotulo, aoFechar, cabecalho, children, largura = 'lg', formato = 'folha', alta = false }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const [fechando, setFechando] = useState(false)
  const semMovimento = useReducedMotion()
  const arrasto = useDragControls()
  const telaPequena = useTelaPequena()
  const { fechado, aberto } = movimentos[formato === 'centro' && telaPequena ? 'folha' : formato]

  useEffect(() => {
    const atual = dialogo.current
    if (atual && !atual.open) atual.showModal()
  }, [])

  // Garante o fechamento mesmo se a animação de saída não terminar (aba em segundo plano, por exemplo).
  useEffect(() => {
    if (!fechando) return
    const tempo = setTimeout(() => dialogo.current?.close(), 300)
    return () => clearTimeout(tempo)
  }, [fechando])

  const fechar = () => (semMovimento ? dialogo.current?.close() : setFechando(true))

  return (
    <motion.dialog
      ref={dialogo}
      aria-label={rotulo}
      onClose={aoFechar}
      onCancel={(e) => {
        e.preventDefault()
        fechar()
      }}
      onClick={(e) => e.target === e.currentTarget && fechar()}
      drag={formato === 'lado' ? false : 'y'}
      dragListener={false}
      dragControls={arrasto}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 1 }}
      onDragEnd={(_, { offset, velocity }) => (offset.y > ARRASTO_QUE_FECHA || velocity.y > VELOCIDADE_QUE_FECHA) && fechar()}
      initial={fechado}
      animate={fechando ? fechado : aberto}
      transition={{ type: 'spring', duration: fechando ? 0.25 : 0.4, bounce: 0 }}
      onAnimationComplete={() => fechando && dialogo.current?.close()}
      className={`max-w-none overflow-hidden border-borda text-left text-base text-texto backdrop:bg-fundo/60 ${alta ? 'mx-0 mt-auto mb-0 h-[92dvh] max-h-none w-full rounded-t-2xl border-t bg-fundo' : `bg-superficie ${moldes[formato]} ${larguras[largura]}`}`}
    >
      <div className={`flex flex-col ${alta ? 'h-full' : alturas[formato]}`}>
        <div
          aria-hidden
          onPointerDown={(e) => arrasto.start(e)}
          className={`flex shrink-0 cursor-grab touch-none justify-center bg-superficie pt-3 pb-1 active:cursor-grabbing ${formato === 'lado' ? 'hidden' : formato === 'centro' ? 'sm:hidden' : ''}`}
        >
          <span className="h-1 w-10 rounded-full bg-texto-suave/40" />
        </div>
        <header className={`flex shrink-0 items-center gap-4 bg-superficie px-4 pb-3 sm:px-6 ${alta ? 'border-b border-borda' : ''} ${formato === 'lado' ? 'pt-[calc(1rem+env(safe-area-inset-top))]' : formato === 'centro' ? 'sm:pt-5' : ''}`}>
          {cabecalho}
          <button
            type="button"
            aria-label="Fechar"
            onClick={fechar}
            className="-mr-2 ml-auto grid size-10 shrink-0 place-items-center rounded-full text-texto-suave transition-colors hover:bg-fundo hover:text-texto"
          >
            <X aria-hidden className="size-5" />
          </button>
        </header>
        {alta ? (
          children
        ) : (
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pt-1 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:gap-6 sm:px-6">
            {children}
          </div>
        )}
      </div>
    </motion.dialog>
  )
}
