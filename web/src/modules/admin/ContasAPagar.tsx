import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Etiqueta, formatarMoeda } from '../../shared'
import { IconeDaCategoria } from '../dashboard'
import type { Recorrente } from './api'
import { contasAPagar } from './contasPendentes'
import { ID_DOS_RECORRENTES } from './RecorrentesDoMes'
import { proximaConta, textoDoVencimentoDaConta } from './vencimento'

const ICONES_A_VISTA = 3

/** O que ainda vai sair neste mês, numa linha; o toque leva à lista de recorrentes. */
export function ContasAPagar({ recorrentes }: { recorrentes: Recorrente[] }) {
  const [hoje] = useState(() => new Date())
  const resumo = contasAPagar(recorrentes)
  if (!resumo) return null
  const { contas, total, ate } = resumo
  const proxima = proximaConta(contas, hoje)
  const vencimento = proxima && textoDoVencimentoDaConta(proxima.dia, hoje)

  return (
    <button
      type="button"
      onClick={() => document.getElementById(ID_DOS_RECORRENTES)?.scrollIntoView()}
      className="flex items-center gap-4 rounded-2xl bg-superficie p-4 text-left transition-colors hover:bg-primaria-suave sm:p-6"
    >
      <span aria-hidden className="flex shrink-0">
        {contas.slice(0, ICONES_A_VISTA).map((c) => (
          <span key={c.descricao} className="-ml-3 grid size-10 place-items-center rounded-full bg-fundo ring-2 ring-superficie first:ml-0">
            <IconeDaCategoria categoria={c.categoria} grupo={c.grupo} className="size-4 opacity-70" />
          </span>
        ))}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">{contas.length === 1 ? '1 conta a pagar' : `${contas.length} contas a pagar`}</span>
        <span className="text-sm text-texto-suave">
          <span className="tabular-nums">{formatarMoeda(total)}</span> até o dia {ate}
        </span>
      </span>
      {vencimento?.perto && <Etiqueta tom="atencao">{vencimento.texto}</Etiqueta>}
      <ChevronRight aria-hidden className="size-4 shrink-0 text-texto-suave" />
    </button>
  )
}
