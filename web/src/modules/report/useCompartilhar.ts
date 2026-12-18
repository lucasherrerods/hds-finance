import { useState } from 'react'
import { entregar } from './arquivos'

const avisos = { compartilhado: null, cancelado: null, baixado: 'Arquivo baixado.', 'precisa-de-toque': null }

/**
 * Gera o arquivo e entrega pelo compartilhamento do aparelho ou como download.
 * Quando o navegador pede um toque novo para compartilhar, o arquivo fica em `pronto`.
 */
export function useCompartilhar() {
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [pronto, setPronto] = useState<File | null>(null)

  async function compartilhar(gerar: () => Promise<File | string>) {
    setOcupado(true)
    setAviso(null)
    setPronto(null)
    const gerado = await gerar()
    setOcupado(false)
    if (typeof gerado === 'string') return setAviso(gerado)
    const entrega = await entregar(gerado)
    if (entrega === 'precisa-de-toque') setPronto(gerado)
    setAviso(avisos[entrega])
  }

  return { ocupado, aviso, pronto, compartilhar }
}
