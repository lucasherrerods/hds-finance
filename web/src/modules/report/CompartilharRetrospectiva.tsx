import { Image, Share2 } from 'lucide-react'
import { useState } from 'react'
import type { Retrospectiva } from '../import'
import { botao } from './estilo'
import { conteudoDaRetrospectiva, desenharImagem } from './imagemDoMes'
import { useCompartilhar } from './useCompartilhar'

/** A imagem do ano é desenhada no navegador, como a do mês: nada vai ao servidor. */
export function CompartilharRetrospectiva({ retrospectiva }: { retrospectiva: Retrospectiva }) {
  const [esconder, setEsconder] = useState(true)
  const { ocupado, aviso, pronto, compartilhar } = useCompartilhar()

  async function imagem() {
    const blob = await desenharImagem(conteudoDaRetrospectiva(retrospectiva, esconder))
    return blob
      ? new File([blob], `retrospectiva-${retrospectiva.ano}.png`, { type: 'image/png' })
      : 'Seu navegador não conseguiu criar a imagem.'
  }

  return (
    <div className="flex flex-col items-start gap-4">
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={esconder} onChange={(e) => setEsconder(e.target.checked)} className="size-4 accent-primaria" />
        Esconder os valores na imagem
      </label>
      <button type="button" disabled={ocupado} onClick={() => void compartilhar(imagem)} className={botao}>
        <Image aria-hidden className="size-4 opacity-70" />
        Compartilhar a retrospectiva
      </button>
      {pronto && (
        <button type="button" onClick={() => void compartilhar(() => Promise.resolve(pronto))} className={botao}>
          <Share2 aria-hidden className="size-4 opacity-70" />
          Pronto, toque para enviar
        </button>
      )}
      <p role="status" className="text-texto-suave empty:hidden">
        {ocupado ? 'Preparando…' : aviso}
      </p>
    </div>
  )
}
