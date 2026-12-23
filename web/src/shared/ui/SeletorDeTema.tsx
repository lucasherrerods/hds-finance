import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { aplicarTema, salvarTema, temaAtual, type Tema } from '../tema/tema'

const TEMAS = [
  { chave: 'claro', rotulo: 'Claro', icone: Sun },
  { chave: 'escuro', rotulo: 'Escuro', icone: Moon },
] as const

/** Os dois temas lado a lado, com o atual marcado. Lembra a escolha neste navegador. */
export function SeletorDeTema() {
  const [tema, setTema] = useState<Tema>(temaAtual)

  function escolher(novo: Tema) {
    aplicarTema(novo)
    salvarTema(novo)
    setTema(novo)
  }

  return (
    <div role="group" aria-label="Tema" className="grid grid-cols-2 gap-1 rounded-full bg-fundo p-1">
      {TEMAS.map(({ chave, rotulo, icone: Icone }) => (
        <button
          key={chave}
          type="button"
          aria-pressed={tema === chave}
          onClick={() => escolher(chave)}
          className={`flex min-h-10 items-center justify-center gap-2 rounded-full text-sm font-medium transition-colors ${
            tema === chave ? 'bg-primaria-suave text-primaria' : 'text-texto-suave hover:text-texto'
          }`}
        >
          <Icone aria-hidden className="size-4" />
          {rotulo}
        </button>
      ))}
    </div>
  )
}
