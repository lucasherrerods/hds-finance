import { useEffect, useState } from 'react'
import { LogoComCartao } from '../shared'

const CHAVE = 'hds-finance:abertura'
/** A soma dos tempos de `.abertura` em tokens.css. */
export const DURACAO_DA_ABERTURA = 2600

function deveTocar(): boolean {
  try {
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches && sessionStorage.getItem(CHAVE) === null
  } catch {
    // Sem armazenamento não dá para saber se já tocou: melhor não repetir a cada página.
    return false
  }
}

/**
 * A intro do site, em qualquer página, uma vez por aba. A página carrega por baixo enquanto ela toca,
 * então ninguém espera por ela à toa, e um toque ou uma tecla pula.
 */
export function Abertura() {
  const [tocando, setTocando] = useState(deveTocar)

  useEffect(() => {
    if (!tocando) return
    const fechar = () => setTocando(false)
    try {
      sessionStorage.setItem(CHAVE, 'vista')
    } catch {
      // Só faria a abertura tocar de novo.
    }
    const fim = setTimeout(fechar, DURACAO_DA_ABERTURA)
    window.addEventListener('keydown', fechar)
    return () => {
      clearTimeout(fim)
      window.removeEventListener('keydown', fechar)
    }
  }, [tocando])

  if (!tocando) return null
  return (
    <div aria-hidden data-testid="abertura" onClick={() => setTocando(false)} className="abertura azul fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-topo">
      <LogoComCartao modo="abertura" fundo="bg-topo" />
    </div>
  )
}
