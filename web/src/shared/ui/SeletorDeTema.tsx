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
    <div role="group" aria-label="Tema" className="flex gap-1 rounded-full border border-borda bg-fundo p-1">
      {TEMAS.map(({ chave, rotulo, icone: Icone }) => (
        <button
          key={chave}
          type="button"
          aria-pressed={tema === chave}
          aria-label={rotulo}
          title={rotulo}
          onClick={() => escolher(chave)}
          className={`grid h-9 w-11 place-items-center rounded-full transition-colors ${
            tema === chave ? 'bg-primaria-suave text-primaria' : 'text-texto-suave hover:text-texto'
          }`}
        >
          <Icone aria-hidden className="size-4" />
        </button>
      ))}
    </div>
  )
}
