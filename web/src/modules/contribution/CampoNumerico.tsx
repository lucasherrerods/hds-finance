import { useId, useState } from 'react'
import { lerValor, valorParaCampo } from '../../shared'

type Props = {
  rotulo: string
  /** O nome inteiro para o leitor de tela, quando o rótulo sozinho se repete na tela. */
  descricao?: string
  valor: number | null
  aoMudar: (valor: number) => void
  inteiro?: boolean
  destaque?: boolean
}

/** Só avisa ao sair do campo ou no Enter: cada mudança refaz as contas na api. O que não é número volta ao que era. */
export function CampoNumerico({ rotulo, descricao, valor, aoMudar, inteiro = false, destaque = false }: Props) {
  // Nulo quando ninguém está digitando: aí o campo mostra o valor de fora.
  const [texto, setTexto] = useState<string | null>(null)
  const id = useId()

  function confirmar() {
    if (texto === null) return
    const novo = lerValor(texto)
    setTexto(null)
    if (Number.isNaN(novo) || (inteiro && !Number.isInteger(novo)) || novo === valor) return
    aoMudar(novo)
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-sm text-texto-suave">
        {rotulo}
      </label>
      <input
        id={id}
        aria-label={descricao}
        inputMode={inteiro ? 'numeric' : 'decimal'}
        value={texto ?? valorParaCampo(valor)}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          confirmar()
        }}
        className={`h-11 w-full min-w-0 rounded-full border bg-fundo px-4 tabular-nums outline-none focus:border-primaria focus:ring-2 focus:ring-primaria/30 ${destaque ? 'border-primaria' : 'border-borda'}`}
      />
    </div>
  )
}
