import { LogoComCartao } from './LogoComCartao'

type Props = {
  /** O que está acontecendo, para o leitor de tela e embaixo da logo. */
  rotulo: string
  /** Cobre a página toda de azul, para as esperas sem painel atrás. */
  telaCheia?: boolean
  className?: string
}

/** A espera com a logo e o cartão. Quando dá para mostrar a tela que vem, use o esqueleto dela. */
export function Carregando({ rotulo, telaCheia = false, className = '' }: Props) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center ${telaCheia ? 'azul fixed inset-0 z-50 bg-topo' : 'overflow-hidden pt-10'} ${className}`}
    >
      <LogoComCartao modo="espera" fundo={telaCheia ? 'bg-topo' : 'bg-fundo'} />
      <span className="text-sm text-texto-suave">{rotulo}</span>
    </div>
  )
}
