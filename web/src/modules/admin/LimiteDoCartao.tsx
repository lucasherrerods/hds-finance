import { Pencil } from 'lucide-react'
import { useState } from 'react'
import { Barra, Dinheiro, Etiqueta, formatarMoeda } from '../../shared'
import type { Orcamento } from './api'
import { botaoSecundario } from './botaoSecundario'
import { EditarLimites } from './EditarLimites'
import { corDaSituacao, rotuloDaSituacao, tomDaSituacao } from './situacaoDoOrcamento'

/** O nome com que a api guarda o limite do cartão, junto dos limites por grupo. */
const CARTAO = 'Cartão'

type Props = {
  limite?: Orcamento | null
  /** O mês dos gastos: "dezembro de 2026". */
  mes: string
  aoSalvar: (mensagem: string) => void
}

/** O gasto do mês no cartão contra o limite que a pessoa escolheu, que não é o limite de crédito do banco. */
export function LimiteDoCartao({ limite, mes, aoSalvar }: Props) {
  const [editando, setEditando] = useState(false)

  return (
    <section aria-label="Limite do cartão" className="flex flex-col justify-center gap-4 rounded-2xl bg-superficie p-4 sm:p-6">
      {limite ? (
        <>
          <div className="flex items-start justify-between gap-4">
            <span className="flex flex-col gap-1">
              <span className="text-sm text-texto-suave">Gasto no cartão em {mes}</span>
              <span className="text-2xl font-bold tracking-tight tabular-nums">
                <Dinheiro>{formatarMoeda(limite.gasto)}</Dinheiro>
              </span>
              <span className="text-sm text-texto-suave tabular-nums">de {formatarMoeda(limite.limite)}</span>
            </span>
            <button
              type="button"
              aria-label="Editar limite do cartão"
              onClick={() => setEditando(true)}
              className="grid size-10 shrink-0 place-items-center rounded-full text-texto-suave transition-colors hover:bg-fundo hover:text-texto"
            >
              <Pencil aria-hidden className="size-4" />
            </button>
          </div>
          <Barra fracao={limite.percentual / 100} cor={corDaSituacao[limite.situacao].barra} />
          <span className="flex items-center gap-2 text-sm text-texto-suave tabular-nums">
            {limite.percentual.toLocaleString('pt-BR')}% do seu limite
            <Etiqueta tom={tomDaSituacao[limite.situacao]}>{rotuloDaSituacao[limite.situacao]}</Etiqueta>
          </span>
        </>
      ) : (
        <>
          <p className="max-w-[60ch] text-texto-suave">Escolha quanto quer gastar no cartão por mês e acompanhe quanto já foi.</p>
          <button type="button" onClick={() => setEditando(true)} className={botaoSecundario}>
            Definir limite
          </button>
        </>
      )}

      {editando && (
        <EditarLimites
          titulo="Limite do cartão"
          explicacao="Quanto gastar no cartão por mês, somando todos. Deixe em branco para não acompanhar."
          orcamento={limite ? [limite] : []}
          grupos={[CARTAO]}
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
