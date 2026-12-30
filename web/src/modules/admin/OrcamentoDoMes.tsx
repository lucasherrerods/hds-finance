import { Pencil, Target } from 'lucide-react'
import { useState } from 'react'
import { Barra, Etiqueta, formatarMoeda, Medidor } from '../../shared'
import type { Orcamento } from './api'
import { EditarLimites } from './EditarLimites'
import { corDaSituacao, rotuloDaSituacao, tomDaSituacao } from './situacaoDoOrcamento'

type Props = {
  orcamento: Orcamento[]
  /** A soma dos grupos com limite, para o arco. */
  total?: Orcamento | null
  /** Os grupos que aceitam limite, na ordem em que aparecem. */
  grupos: string[]
  /** Depois de salvar, para o painel buscar o histórico de novo. */
  aoSalvar: (mensagem: string) => void
}

/** Limite por grupo no mês mais recente. A situação vem escrita, além da cor da barra. */
export function OrcamentoDoMes({ orcamento, total, grupos, aoSalvar }: Props) {
  const [editando, setEditando] = useState(false)

  return (
    <section aria-label="Orçamento do mês" className="flex flex-col gap-4 rounded-2xl bg-superficie p-4 sm:p-6">
      <header className="flex items-center justify-between gap-4">
        <h3 className="flex items-center gap-2 titulo-do-cartao">
          <Target aria-hidden className="size-4 opacity-70" />
          Orçamento do mês
        </h3>
        {orcamento.length > 0 && (
          <button
            type="button"
            onClick={() => setEditando(true)}
            className="flex shrink-0 items-center gap-2 rounded-full px-3 py-1 text-sm whitespace-nowrap text-texto-suave transition-colors hover:bg-fundo hover:text-texto"
          >
            <Pencil aria-hidden className="size-3.5 opacity-70" />
            Editar limites
          </button>
        )}
      </header>

      {orcamento.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-texto-suave">Defina um limite por mês para cada grupo e acompanhe quanto já foi.</p>
          <button
            type="button"
            onClick={() => setEditando(true)}
            className="rounded-full border border-borda px-4 py-2 text-sm font-medium transition-colors hover:border-primaria"
          >
            Definir limites
          </button>
        </div>
      ) : (
        <>
          {total && (
            <Medidor
              valor={total.percentual}
              rotulo={`${total.percentual.toLocaleString('pt-BR')}% do limite do mês`}
              centro={formatarMoeda(total.gasto)}
              detalhe={`de ${formatarMoeda(total.limite)}`}
              cor={corDaSituacao[total.situacao].arco}
            />
          )}
          <ul className="flex flex-col gap-4">
            {orcamento.map((o) => (
              <li key={o.grupo} role="group" aria-label={o.grupo} className="flex flex-col gap-2">
                <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="font-medium">{o.grupo}</span>
                  <span className="text-sm text-texto-suave tabular-nums">
                    {formatarMoeda(o.gasto)} de {formatarMoeda(o.limite)}
                  </span>
                </span>
                <Barra fracao={o.percentual / 100} cor={corDaSituacao[o.situacao].barra} />
                <span className="flex items-center gap-2 text-sm text-texto-suave tabular-nums">
                  {o.percentual.toLocaleString('pt-BR')}%<Etiqueta tom={tomDaSituacao[o.situacao]}>{rotuloDaSituacao[o.situacao]}</Etiqueta>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {editando && (
        <EditarLimites
          titulo="Limites por grupo"
          explicacao="Quanto gastar por mês em cada grupo. Deixe em branco para não acompanhar."
          orcamento={orcamento}
          grupos={grupos}
          aoFechar={() => setEditando(false)}
          aoSalvar={(mensagem) => {
            setEditando(false)
            aoSalvar(mensagem)
          }}
        />
      )}
    </section>
  )
}
