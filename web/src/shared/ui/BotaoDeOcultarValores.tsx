import { Eye, EyeOff } from 'lucide-react'
import { useEffect, useState } from 'react'

const raiz = () => document.documentElement

/** Borra os valores em dinheiro da tela, para mostrar o painel a alguém. Vale só enquanto a página está aberta. */
export function BotaoDeOcultarValores({ className = '' }: { className?: string }) {
  const [ocultos, setOcultos] = useState(() => raiz().dataset.valores === 'ocultos')

  useEffect(() => {
    if (ocultos) raiz().dataset.valores = 'ocultos'
    else delete raiz().dataset.valores
    // Saindo do painel, o resto do site volta a mostrar os números.
    return () => {
      delete raiz().dataset.valores
    }
  }, [ocultos])

  const Icone = ocultos ? EyeOff : Eye
  const rotulo = ocultos ? 'Mostrar valores' : 'Esconder valores'

  return (
    <button
      type="button"
      onClick={() => setOcultos(!ocultos)}
      aria-label={rotulo}
      aria-pressed={ocultos}
      title={rotulo}
      className={`grid size-10 place-items-center rounded-full text-texto-suave transition-colors hover:bg-superficie hover:text-texto ${className}`}
    >
      <Icone aria-hidden className="size-5" />
    </button>
  )
}
