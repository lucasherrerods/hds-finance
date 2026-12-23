import { useId } from 'react'
import { Logo } from './Logo'

/**
 * A marca do site: a logo com o cartão saindo de trás dela, como na abertura. O cartão é recortado em volta do
 * círculo, então ela serve em qualquer fundo; a logo segue a cor do texto. Abaixo de 40px, use só a `Logo`.
 * O mesmo desenho está nos ícones do aplicativo, gerados por `web/scripts/gerar-icones.ps1`.
 */
export function Marca({ className = 'size-11' }: { className?: string }) {
  const recorte = useId()
  return (
    <span aria-hidden className={`relative inline-block shrink-0 ${className}`}>
      <svg viewBox="0 0 120 120" className="absolute inset-0 size-full">
        <mask id={recorte}>
          <rect width="120" height="120" fill="white" />
          <circle cx="60" cy="76" r="47" fill="black" />
        </mask>
        <g mask={`url(#${recorte})`}>
          <g transform="rotate(-8 60 40)">
            <rect x="15" y="8" width="90" height="58" rx="10" fill="var(--color-cartao)" />
            <rect x="25" y="17" width="26" height="6" rx="3" fill="var(--color-sobre-topo)" opacity="0.8" />
            <rect x="82" y="16" width="14" height="10" rx="3" fill="var(--color-sobre-topo)" opacity="0.6" />
          </g>
        </g>
      </svg>
      <Logo className="absolute! top-[27.5%] left-[14%] size-[72%]" />
    </span>
  )
}
