import { FileText, Image, Share2 } from 'lucide-react'
import { useState } from 'react'
import type { Ajuste, ResumoMensal } from '../import'
import { gerarPdf, nomeDaImagem, nomeDoPdf } from './arquivos'
import { conteudoDaImagem, desenharImagem } from './imagemDoMes'
import { botao } from './estilo'
import { useCompartilhar } from './useCompartilhar'

type Props = { arquivos?: File[]; ajustes?: Ajuste[]; mes: ResumoMensal }

/** A imagem sai do navegador; o PDF, da api. Nenhum dos dois fica guardado. */
export function CompartilharMes({ arquivos, ajustes, mes }: Props) {
  const [esconder, setEsconder] = useState(true)
  const { ocupado, aviso, pronto, compartilhar } = useCompartilhar()

  async function imagem() {
    const blob = await desenharImagem(conteudoDaImagem(mes, esconder))
    return blob ? new File([blob], nomeDaImagem(mes), { type: 'image/png' }) : 'Seu navegador não conseguiu criar a imagem.'
  }

  async function pdf() {
    const resultado = await gerarPdf(mes, arquivos, ajustes)
    return resultado.ok ? new File([resultado.pdf], nomeDoPdf(mes), { type: 'application/pdf' }) : resultado.mensagem
  }

  return (
    <div className="flex flex-col items-start gap-4">
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={esconder} onChange={(e) => setEsconder(e.target.checked)} className="size-4 accent-primaria" />
        Esconder os valores na imagem
      </label>
      <div className="flex flex-wrap gap-4">
        <button type="button" disabled={ocupado} onClick={() => void compartilhar(imagem)} className={botao}>
          <Image aria-hidden className="size-4 opacity-70" />
          Compartilhar imagem
        </button>
        <button type="button" disabled={ocupado} onClick={() => void compartilhar(pdf)} className={botao}>
          <FileText aria-hidden className="size-4 opacity-70" />
          Compartilhar PDF
        </button>
      </div>
      <p className="text-sm text-texto-suave">O PDF sempre mostra os valores.</p>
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
