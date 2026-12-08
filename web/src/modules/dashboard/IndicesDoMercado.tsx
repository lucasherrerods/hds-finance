import { Landmark } from 'lucide-react'
import { formatarMoeda } from '../../shared'
import { cdiAcimaDaInflacao, formatarPercentual, itensDosIndices, type Indices } from './indices'

type Props = { indices: Indices; comRendimento?: boolean }

/** A régua do mercado: CDI, inflação e Selic do Banco Central, e quanto o aplicado renderia a 100% do CDI. */
export function IndicesDoMercado({ indices, comRendimento = false }: Props) {
  const itens = itensDosIndices(indices)
  if (itens.length === 0) return null
  const real = cdiAcimaDaInflacao(indices)

  return (
    <section aria-label="Índices do mercado" className="flex min-w-0 flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
      <h2 className="flex items-center gap-2 text-sm font-medium tracking-wider text-texto-suave uppercase">
        <Landmark aria-hidden className="size-4 opacity-70" />
        Régua do mercado
      </h2>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {itens.map((item) => (
          <div key={item.rotulo} role="group" aria-label={item.rotulo} className="flex min-w-0 flex-col gap-1 rounded-xl bg-fundo p-4">
            <dt className="text-sm text-texto-suave">{item.rotulo}</dt>
            <dd className="font-semibold tabular-nums">{item.valor}</dd>
            <dd className="text-sm text-texto-suave">{item.detalhe}</dd>
          </div>
        ))}
      </dl>
      {comRendimento && indices.rendimentoEstimado !== null && (
        <p className="text-texto-suave">
          A 100% do CDI, o que você tem aplicado renderia cerca de{' '}
          <span className="font-semibold text-texto tabular-nums">{formatarMoeda(indices.rendimentoEstimado)}</span> no mês. É uma estimativa: o
          extrato não traz o rendimento de verdade.
        </p>
      )}
      {real !== null && (
        <p className="text-sm text-texto-suave">
          Em 12 meses, o CDI {real >= 0 ? `ganhou ${formatarPercentual(real)} da inflação` : `perdeu ${formatarPercentual(-real)} para a inflação`}.
        </p>
      )}
      <p className="text-sm text-texto-suave">Fonte: Banco Central (SGS).</p>
    </section>
  )
}
