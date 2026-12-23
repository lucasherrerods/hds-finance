import { LinhaDesenhando } from './LinhaDesenhando'
import { Logo } from './Logo'

type Props = {
  /** O que está acontecendo, para o leitor de tela e embaixo da linha. */
  rotulo: string
  /** Cobre a página toda de azul, com a logo parada, para as esperas sem painel atrás. */
  telaCheia?: boolean
  className?: string
}

/** A espera curta: a linha de gastos se desenhando. Quando dá para mostrar a tela que vem, use o esqueleto dela. */
export function Carregando({ rotulo, telaCheia = false, className = '' }: Props) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-6 ${telaCheia ? 'azul fixed inset-0 z-50' : 'py-12 text-primaria'} ${className}`}
    >
      {telaCheia && <Logo className="size-16" />}
      <LinhaDesenhando className="h-12 w-40" />
      <span className="text-sm text-texto-suave">{rotulo}</span>
    </div>
  )
}
