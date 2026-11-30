import { useEffect, useState } from 'react'

const CONSULTA = '(max-width: 639px)'

/** Verdadeiro no celular (abaixo do `sm` do Tailwind). Sem `matchMedia`, como nos testes, é tela grande. */
export function useTelaPequena() {
  const [pequena, setPequena] = useState(() => consultar()?.matches ?? false)

  useEffect(() => {
    const consulta = consultar()
    if (!consulta) return
    const mudou = () => setPequena(consulta.matches)
    consulta.addEventListener('change', mudou)
    return () => consulta.removeEventListener('change', mudou)
  }, [])

  return pequena
}

const consultar = () => (typeof window.matchMedia === 'function' ? window.matchMedia(CONSULTA) : null)
