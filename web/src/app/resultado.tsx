import { useState, type ReactNode } from 'react'
import { ContextoDoResultado, type Resultado } from './contextoDoResultado'

/**
 * Guarda o último extrato enviado só na memória da aba, para o dashboard usar.
 * Nunca vai para o localStorage: recarregar a página ou fechar a aba apaga o resumo. O arquivo em si pode ficar no IndexedDB (ver arquivosSalvos).
 */
export function ProvedorDoResultado({ children }: { children: ReactNode }) {
  const [resultado, setResultado] = useState<Resultado | null>(null)
  return (
    <ContextoDoResultado.Provider value={{ resultado, definir: setResultado, esquecer: () => setResultado(null) }}>
      {children}
    </ContextoDoResultado.Provider>
  )
}
