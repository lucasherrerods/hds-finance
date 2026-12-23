import { CreditCard, FileDown, PiggyBank, Sparkles, TrendingUp, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { linhasDoRitmo, type Indicador } from '../../modules/dashboard'
import type { PontoDoRitmo } from '../../modules/import'
import { formatarMoeda, formatarPercentual } from '../../shared'

type Props = { mes: string; indicadores: Indicador[]; ritmo: PontoDoRitmo[]; comCartoes: boolean }

/** O topo colorido da Visão geral: quanto saiu, o ritmo contra o mês anterior e os atalhos. A folha com o resto sobe por cima dele. */
export function TopoNoCelular({ mes, indicadores, ritmo, comCartoes }: Props) {
  const saiu = indicadores.find((i) => i.tipo === 'saida')
  const outros = indicadores.filter((i) => i !== saiu)
  const linhas = linhasDoRitmo(ritmo)
  const atalhos: { para: string; rotulo: string; icone: LucideIcon }[] = [
    { para: 'evolucao', rotulo: 'Evolução', icone: TrendingUp },
    comCartoes ? { para: 'cartao', rotulo: 'Cartões', icone: CreditCard } : { para: 'relatorio', rotulo: 'Relatório', icone: FileDown },
    { para: 'investimentos', rotulo: 'Investir', icone: PiggyBank },
    { para: 'retrospectiva', rotulo: 'Seu ano', icone: Sparkles },
  ]

  return (
    <section aria-label="Resumo do mês" className="-mx-4 -mt-5 emenda-do-topo flex flex-col gap-5 bg-topo pt-4 pb-12 text-sobre-topo">
      <div className="flex flex-col items-center px-4 text-center">
        <h1 className="text-sm text-sobre-topo-suave">Saiu em {mes}</h1>
        <span className="text-5xl font-bold tracking-tight tabular-nums">{formatarMoeda(saiu?.valor ?? 0)}</span>
        {saiu?.variacao != null && <span className="mt-1 text-sm text-sobre-topo-suave">{formatarPercentual(saiu.variacao)} vs. mês anterior</span>}
      </div>

      {linhas && (
        <figure className="flex flex-col gap-3">
          <div className="relative mr-4 h-20">
            <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="size-full overflow-visible" fill="none" strokeLinejoin="round" strokeLinecap="round">
              <polyline points={linhas.anterior} className="stroke-sobre-topo-suave" strokeWidth={1.5} strokeDasharray="2 5" vectorEffect="non-scaling-stroke" />
              <polyline points={linhas.atual} className="stroke-sobre-topo" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
            </svg>
            <span aria-hidden className="absolute -mt-1.5 -ml-1.5 size-3 rounded-full bg-sobre-topo" style={{ left: `${linhas.fim.x}%`, top: `${linhas.fim.y}%` }} />
          </div>
          <figcaption className="flex justify-center gap-5 text-sm text-sobre-topo-suave">
            <span className="flex items-center gap-2">
              <span aria-hidden className="w-4 border-t-2 border-sobre-topo" /> Este mês
            </span>
            <span className="flex items-center gap-2">
              <span aria-hidden className="w-4 border-t-2 border-dotted border-sobre-topo-suave" /> Mês anterior
            </span>
          </figcaption>
        </figure>
      )}

      <dl className="mx-4 grid grid-cols-2 gap-3">
        {outros.map((i) => (
          <div key={i.rotulo} className="flex flex-col rounded-2xl bg-topo-claro px-4 py-3">
            <dt className="text-sm text-sobre-topo-suave">{i.rotulo}</dt>
            <dd className="text-lg font-semibold tabular-nums">{formatarMoeda(i.valor ?? 0)}</dd>
          </div>
        ))}
      </dl>

      <nav aria-label="Atalhos do mês" className="px-2">
        <ul className="grid grid-cols-4">
          {atalhos.map(({ para, rotulo, icone: Icone }) => (
            <li key={para}>
              <Link to={para} className="flex flex-col items-center gap-1.5 text-sm">
                <span className="grid size-12 place-items-center rounded-full bg-topo-claro">
                  <Icone aria-hidden className="size-5" />
                </span>
                {rotulo}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  )
}
