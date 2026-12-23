import { CreditCard, FileDown, PiggyBank, Sparkles, TrendingUp, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { linhasDoRitmo, type Indicador } from '../../modules/dashboard'
import type { PontoDoRitmo } from '../../modules/import'
import { formatarMoeda, formatarPercentual } from '../../shared'

type Props = { mes: string; indicadores: Indicador[]; ritmo: PontoDoRitmo[]; comCartoes: boolean }

/** O topo azul da Visão geral: quanto saiu, o ritmo contra o mês anterior e os atalhos. No computador, o gráfico vai para o lado. */
export function TopoDaVisaoGeral({ mes, indicadores, ritmo, comCartoes }: Props) {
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
    <section
      aria-label="Resumo do mês"
      className="azul faixa faixa-final emenda-do-topo encosta-no-cabecalho flex flex-col gap-5 pt-4 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-16 lg:gap-y-8 lg:pt-10"
    >
      <div role="group" aria-label="Saiu" className="flex flex-col items-center text-center lg:items-start lg:text-left">
        <h1 className="text-sm text-texto-suave sm:text-base">Saiu em {mes}</h1>
        <span className="text-5xl font-bold tracking-tight tabular-nums sm:text-6xl">{formatarMoeda(saiu?.valor ?? 0)}</span>
        <Variacao valor={saiu?.variacao} />
      </div>

      {linhas && (
        <figure className="flex flex-col gap-3 max-sm:-ml-4 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <div className="relative h-20 sm:h-40 lg:h-auto lg:min-h-56 lg:flex-1">
            <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" fill="none" strokeLinejoin="round" strokeLinecap="round">
              <polyline points={linhas.anterior} className="stroke-texto-suave" strokeWidth={1.5} strokeDasharray="2 5" vectorEffect="non-scaling-stroke" />
              <polyline points={linhas.atual} className="stroke-texto" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
            </svg>
            <span aria-hidden className="absolute -mt-1.5 -ml-1.5 size-3 rounded-full bg-texto" style={{ left: `${linhas.fim.x}%`, top: `${linhas.fim.y}%` }} />
          </div>
          <figcaption className="flex justify-center gap-5 text-sm text-texto-suave">
            <span className="flex items-center gap-2">
              <span aria-hidden className="w-4 border-t-2 border-texto" /> Este mês
            </span>
            <span className="flex items-center gap-2">
              <span aria-hidden className="w-4 border-t-2 border-dotted border-texto-suave" /> Mês anterior
            </span>
          </figcaption>
        </figure>
      )}

      <div className="grid grid-cols-2 gap-3">
        {outros.map((i) => (
          <div key={i.rotulo} role="group" aria-label={i.rotulo} className="flex flex-col rounded-2xl bg-superficie px-4 py-3">
            <span className="text-sm text-texto-suave">{i.rotulo}</span>
            <span className="text-lg font-semibold tabular-nums sm:text-xl">{formatarMoeda(i.valor ?? 0)}</span>
            <span className="hidden sm:block">
              <Variacao valor={i.variacao} />
            </span>
          </div>
        ))}
      </div>

      <nav aria-label="Atalhos do mês" className="max-sm:-mx-2">
        <ul className="grid grid-cols-4">
          {atalhos.map(({ para, rotulo, icone: Icone }) => (
            <li key={para}>
              <Link to={para} className="group flex flex-col items-center gap-1.5 text-sm">
                <span className="grid size-12 place-items-center rounded-full bg-superficie transition-transform group-hover:-translate-y-0.5">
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

function Variacao({ valor }: { valor?: number | null }) {
  if (valor == null || Math.round(valor) === 0) return null
  return <span className="mt-1 text-sm text-texto-suave">{formatarPercentual(valor)} vs. mês anterior</span>
}
