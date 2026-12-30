import { useState } from 'react'
import { Dialogo, folhaNoCelular, lerValor, valorParaCampo } from '../../shared'
import { definirOrcamento, type Orcamento } from './api'

type Props = {
  titulo: string
  explicacao: string
  orcamento: Orcamento[]
  grupos: string[]
  aoFechar: () => void
  aoSalvar: (mensagem: string) => void
}

/** O limite por mês de um ou mais nomes: os grupos, ou só o cartão. */
export function EditarLimites({ titulo, explicacao, orcamento, grupos, aoFechar, aoSalvar }: Props) {
  const atuais = Object.fromEntries(orcamento.map((o) => [o.grupo, valorParaCampo(o.limite)]))
  const [valores, setValores] = useState<Record<string, string>>(atuais)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function salvar() {
    setSalvando(true)
    setErro(null)
    const mudados = grupos.filter((g) => (valores[g] ?? '') !== (atuais[g] ?? ''))
    for (const grupo of mudados) {
      const texto = (valores[grupo] ?? '').trim()
      const limite = texto === '' ? null : lerValor(texto)
      if (Number.isNaN(limite)) {
        setSalvando(false)
        return setErro(`Confira o limite de ${grupo}.`)
      }
      const resultado = await definirOrcamento(grupo, limite)
      if (!resultado.ok) {
        setSalvando(false)
        return setErro(resultado.mensagem)
      }
    }
    aoSalvar(mudados.length > 0 ? 'Limites salvos.' : 'Nada mudou nos limites.')
  }

  return (
    <Dialogo
      rotulo={titulo}
      aoFechar={aoFechar}
      entrada="baixo"
      className={folhaNoCelular('sm:max-w-lg')}
      cabecalho={<h2 className="text-lg font-semibold tracking-tight">{titulo}</h2>}
    >
      <p className="text-texto-suave">{explicacao}</p>
      <ul className="flex flex-col gap-3">
        {grupos.map((g) => (
          <li key={g} className="flex items-center justify-between gap-4">
            <label htmlFor={`limite-${g}`}>{g}</label>
            <span className="relative">
              <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-texto-suave">
                R$
              </span>
              <input
                id={`limite-${g}`}
                aria-label={`Limite de ${g}`}
                inputMode="decimal"
                value={valores[g] ?? ''}
                onChange={(e) => setValores({ ...valores, [g]: e.target.value })}
                className="h-10 w-36 rounded-xl border border-borda bg-fundo pr-3 pl-9 text-right tabular-nums outline-none focus-visible:border-primaria focus-visible:ring-2 focus-visible:ring-primaria/30"
              />
            </span>
          </li>
        ))}
      </ul>
      {erro && (
        <p role="alert" className="text-saida">
          {erro}
        </p>
      )}
      <button
        type="button"
        disabled={salvando}
        onClick={() => void salvar()}
        className="self-end rounded-full bg-primaria px-6 py-3 font-medium text-primaria-texto transition-opacity disabled:opacity-50"
      >
        {salvando ? 'Salvando…' : 'Salvar'}
      </button>
    </Dialogo>
  )
}
