import { CreditCard, FileDown, PiggyBank, Sparkles, TrendingUp, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Projecao } from '../../modules/admin'
import { comparacaoDoRitmo, Destaque, linhasDoRitmo, type Indicador } from '../../modules/dashboard'
import type { Painel } from '../../modules/import'
import { Dinheiro, formatarMoeda, formatarPercentual } from '../../shared'

type Props = {
  mes: string
  indicadores: Indicador[]
  painel: Painel | null
  /** Só no mês corrente da conta: o número principal passa a ser o que ainda dá para gastar. */
  projecao?: Projecao | null
  comCartoes: boolean
}

const corDaFaixa: Record<Indicador['tipo'], string> = { entrada: 'bg-entrada', saida: 'bg-saida', neutro: 'bg-acao-no-topo' }

/** O topo azul da Visão geral: o número do mês, o ritmo contra o mês anterior e os atalhos. No computador, o gráfico vai para o lado. */
export function TopoDaVisaoGeral({ mes, indicadores, painel, projecao, comCartoes }: Props) {
  const saiu = indicadores.find((i) => i.tipo === 'saida')
  const numeros = projecao ? indicadores : indicadores.filter((i) => i !== saiu)
  const atalhos: { para: string; rotulo: string; icone: LucideIcon }[] = [
    { para: 'evolucao', rotulo: 'Evolução', icone: TrendingUp },
    comCartoes ? { para: 'cartao', rotulo: 'Cartões', icone: CreditCard } : { para: 'relatorio', rotulo: 'Relatório', icone: FileDown },
    { para: 'investimentos', rotulo: 'Investir', icone: PiggyBank },
    { para: 'retrospectiva', rotulo: 'Seu ano', icone: Sparkles },
  ]

  return (
    <section
      aria-label="Resumo do mês"
      className="azul faixa faixa-final emenda-do-topo encosta-no-cabecalho flex flex-col gap-6 pt-4 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-16 lg:gap-y-8 lg:pt-10"
    >
      {projecao ? (
        <Livre projecao={projecao} mes={mes} />
      ) : (
        <Principal rotulo="Saiu" titulo={`Saiu em ${mes}`} valor={saiu?.valor ?? 0}>
          <Variacao valor={saiu?.variacao} />
        </Principal>
      )}

      {painel && (
        <div className="flex min-w-0 flex-col gap-6 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <Ritmo painel={painel} />
          <Destaque painel={painel} />
        </div>
      )}

      <div className="flex justify-between gap-3 sm:justify-start sm:gap-10">
        {numeros.map((i) => (
          <div key={i.rotulo} role="group" aria-label={i.rotulo} className={`flex min-w-0 gap-2 sm:gap-3 ${projecao ? '' : 'flex-1 sm:flex-none'}`}>
            <span aria-hidden className={`w-1 shrink-0 rounded-full ${corDaFaixa[i.tipo]}`} />
            <span className="flex min-w-0 flex-col">
              <span className="text-sm text-texto-suave">{i.rotulo}</span>
              <span className="font-semibold tracking-tight tabular-nums sm:text-xl">{formatarMoeda(i.valor ?? 0)}</span>
              <span className="hidden sm:block">
                <Variacao valor={i.variacao} curta />
              </span>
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

function Principal({ rotulo, titulo, valor, children }: { rotulo: string; titulo: string; valor: number; children?: ReactNode }) {
  return (
    <div role="group" aria-label={rotulo} className="flex flex-col items-center text-center lg:items-start lg:text-left">
      <h1 className="text-sm text-texto-suave sm:text-base">{titulo}</h1>
      <span className="text-5xl font-bold tracking-tight tabular-nums sm:text-6xl"><Dinheiro>{formatarMoeda(valor)}</Dinheiro></span>
      {children}
    </div>
  )
}

function Livre({ projecao: p, mes }: { projecao: Projecao; mes: string }) {
  const faltam = p.diasNoMes - p.diasPassados
  const passou = p.livre < 0
  return (
    <Principal rotulo="Livre no mês" titulo={passou ? `Você passou do que ${mes} deixava gastar` : `Você ainda pode gastar em ${mes}`} valor={Math.abs(p.livre)}>
      {!passou && faltam > 0 && (
        <span className="mt-1 text-sm text-texto-suave">
          <span className="tabular-nums">{formatarMoeda(p.livrePorDia)}</span> por dia, {faltam === 1 ? 'falta 1 dia' : `faltam ${faltam} dias`}
        </span>
      )}
    </Principal>
  )
}

/** A linha fica verde abaixo do mês anterior e vermelha acima; a etiqueta diz o mesmo por escrito. */
function Ritmo({ painel }: { painel: Painel }) {
  const linhas = linhasDoRitmo(painel.ritmo)
  if (!linhas) return null
  const comparacao = comparacaoDoRitmo(painel.ritmo)
  const acima = (comparacao?.diferenca ?? 0) > 0
  const { x, y } = linhas.fim
  const surge = { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { delay: 0.9, duration: 0.3 } }

  return (
    <figure className={`flex flex-1 flex-col gap-3 max-sm:-ml-4 ${!comparacao ? 'text-texto' : acima ? 'text-saida' : 'text-entrada'}`}>
      <div className="relative h-28 sm:h-40 lg:h-auto lg:min-h-48 lg:flex-1">
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" fill="none" strokeLinejoin="round" strokeLinecap="round">
          <polyline points={linhas.anterior} className="stroke-texto-suave" strokeWidth={1.5} strokeDasharray="2 5" vectorEffect="non-scaling-stroke" />
        </svg>
        <motion.svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          fill="none"
          strokeLinejoin="round"
          strokeLinecap="round"
          initial={{ clipPath: 'inset(-10% 100% -10% 0%)' }}
          animate={{ clipPath: 'inset(-10% 0% -10% 0%)' }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        >
          <polyline points={linhas.atual} stroke="currentColor" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
        </motion.svg>
        <motion.span aria-hidden {...surge} className="absolute -mt-2 -ml-2 size-4 rounded-full border-3 border-current bg-fundo" style={{ left: `${x}%`, top: `${y}%` }} />
        {comparacao && comparacao.diferenca !== 0 && (
          // A etiqueta fica embaixo do ponto, longe da linha, e nunca sai do gráfico.
          <motion.span
            {...surge}
            className={`absolute rounded-md px-2 py-1 text-xs font-semibold whitespace-nowrap text-topo tabular-nums ${acima ? 'bg-saida' : 'bg-entrada'}`}
            style={{ left: `${x}%`, top: `${y}%`, translate: `${x > 80 ? '-85%' : x < 20 ? '-15%' : '-50%'} ${y > 60 ? '-150%' : '65%'}` }}
          >
            {formatarMoeda(Math.abs(comparacao.diferenca))} {acima ? 'acima' : 'abaixo'}
          </motion.span>
        )}
      </div>
      <figcaption className="flex justify-center gap-5 text-sm text-texto-suave">
        <span className="flex items-center gap-2">
          <span aria-hidden className={`w-4 border-t-2 ${!comparacao ? 'border-texto' : acima ? 'border-saida' : 'border-entrada'}`} /> Este mês
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden className="w-4 border-t-2 border-dotted border-texto-suave" /> Mês anterior
        </span>
      </figcaption>
    </figure>
  )
}

function Variacao({ valor, curta = false }: { valor?: number | null; curta?: boolean }) {
  if (valor == null || Math.round(valor) === 0) return null
  return <span className="mt-1 text-sm text-texto-suave">{formatarPercentual(valor)} <span className={curta ? 'sr-only' : undefined}>vs. mês anterior</span></span>
}
