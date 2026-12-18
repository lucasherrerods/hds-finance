import { useId } from 'react'
import { CAIXA_DA_LOGO, CAMINHO_DA_LOGO } from './logoVetorial'

type Props = {
  /** O que está acontecendo, para o leitor de tela e embaixo da logo. */
  rotulo: string
  /** Cobre a página toda, para as esperas em que não há nada para mostrar ainda. */
  telaCheia?: boolean
  className?: string
}

/**
 * A espera com a logo: ela fica apagada como um trilho, um traço corre pelo anel e as letras acendem a cada volta.
 * Em preto e branco nos dois temas (a cor do texto). Com "reduzir movimento", só as letras pulsam devagar.
 */
export function Carregando({ rotulo, telaCheia = false, className = '' }: Props) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-4 text-texto ${telaCheia ? 'fixed inset-0 z-50 bg-fundo' : 'py-12'} ${className}`}
    >
      <svg aria-hidden viewBox={CAIXA_DA_LOGO} className="size-20">
        <defs>
          <mask id={`traco${id}`}>
            <circle className="carregando-traco" cx="195" cy="190" r="168" fill="none" stroke="white" strokeWidth="52" pathLength={100} />
          </mask>
          <mask id={`miolo${id}`}>
            <circle cx="195" cy="190" r="150" fill="white" />
          </mask>
        </defs>
        <path d={CAMINHO_DA_LOGO} fillRule="evenodd" fill="currentColor" opacity={0.14} />
        <path d={CAMINHO_DA_LOGO} fillRule="evenodd" fill="currentColor" mask={`url(#traco${id})`} />
        <path className="carregando-letras" d={CAMINHO_DA_LOGO} fillRule="evenodd" fill="currentColor" mask={`url(#miolo${id})`} />
      </svg>
      <span className="text-sm text-texto-suave">{rotulo}</span>
    </div>
  )
}
