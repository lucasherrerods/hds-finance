import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, PiggyBank } from 'lucide-react'
import { lazy, Suspense, useState, type ComponentProps } from 'react'
import { Dinheiro, formatarData, formatarMesCurto, formatarMoeda, formatarMoedaComSinal } from '../../shared'
import type { Carteira, ResumoMensal, TransacaoCategorizada } from '../import'
import {
  agruparTrocas,
  movimentacoesDeInvestimento,
  resumoDosInvestimentos,
  totaisDaCarteira,
  valoresDaCarteira,
  type ItemDasMovimentacoes,
} from './investimentos'
import { OndeEstaODinheiro } from './OndeEstaODinheiro'
import { ProventosPorMes } from './ProventosPorMes'

// O Recharts só baixa quando há gráfico para mostrar.
const EvolucaoDasClasses = lazy(() => import('./GraficoDeInvestimentos').then((m) => ({ default: m.EvolucaoDasClasses })))

const POR_VEZ = 8

const carteiraVazia: Carteira = { produtos: [], porMes: [], proventos: [], totalDeProventos: 0 }

const Espera = ({ altura }: { altura: string }) => <div aria-hidden className={`${altura} esqueleto rounded-2xl`} />

const cartao = 'flex min-w-0 flex-col gap-4 rounded-2xl bg-superficie p-4 sm:p-6'
const tituloDoCartao = 'titulo-do-cartao'

type Props = { meses: ResumoMensal[]; transacoes: TransacaoCategorizada[]; carteira?: Carteira } & Omit<ComponentProps<typeof OndeEstaODinheiro>, 'carteira'>

/** Onde o dinheiro está (renda fixa e variável, por produto), os proventos, a evolução e as movimentações. */
export function InvestimentosDoPeriodo({ meses, transacoes, carteira = carteiraVazia, aoApagarPosicao, aoInformarCusto }: Props) {
  const [todas, setTodas] = useState(false)
  const resumo = resumoDosInvestimentos(meses)
  const totais = totaisDaCarteira(carteira)
  const itens = agruparTrocas(movimentacoesDeInvestimento(transacoes))
  const visiveis = todas ? itens : itens.slice(0, POR_VEZ)
  const valor = carteira.valor
  const ultimoMes = meses.at(-1)
  const titulo = valor ? 'Vale hoje' : 'Aplicado hoje'

  return (
    <div className="flex flex-col gap-4 sm:gap-8">
      <section
        aria-label={titulo}
        className="flex flex-col items-center gap-2 pt-4 text-center azul faixa faixa-final encosta sm:grid sm:grid-cols-[1fr_auto] sm:items-end sm:gap-x-6 sm:text-left"
      >
        <span className="flex items-center gap-2 text-texto-suave">
          <PiggyBank aria-hidden className="size-4 opacity-70" />
          {titulo}
        </span>
        <span className="text-4xl leading-tight font-bold tracking-[-0.03em] tabular-nums sm:col-start-1 sm:text-6xl"><Dinheiro>{formatarMoeda(valoresDaCarteira(carteira).total)}</Dinheiro></span>
        <span className="max-w-[48ch] text-texto-suave sm:pb-1">
          {valor
            ? `Pela posição da B3 de ${formatarData(valor.data)}. ${formatarMoeda(totais.total)} foram aplicados pela conta.`
            : resumo.taxaDeInvestimento !== null
            ? `${resumo.taxaDeInvestimento.toLocaleString('pt-BR')}% do que entrou no período foi guardado.`
            : 'Somando renda fixa e variável.'}
        </span>
      </section>

      <OndeEstaODinheiro carteira={carteira} aoApagarPosicao={aoApagarPosicao} aoInformarCusto={aoInformarCusto} />

      {ultimoMes && <ProventosPorMes proventos={carteira.proventos} referencia={ultimoMes} />}

      {carteira.porMes.length > 1 && (
        <Suspense fallback={<Espera altura="h-[352px]" />}>
          <EvolucaoDasClasses carteira={carteira} />
        </Suspense>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <MesAMes meses={meses} />

        <section aria-label="Movimentações" className={cartao}>
          <h2 className={tituloDoCartao}>Movimentações</h2>
          {visiveis.length === 0 ? (
            <p className="text-texto-suave">Nenhuma movimentação neste extrato.</p>
          ) : (
            <ul className="flex flex-col">
              {visiveis.map((item, i) => (
                <Movimentacao key={item.tipo === 'troca' ? `troca-${item.data}` : (item.transacao.chave ?? `${item.transacao.data}-${i}`)} item={item} />
              ))}
            </ul>
          )}
          {itens.length > POR_VEZ && (
            <button type="button" onClick={() => setTodas(!todas)} className="self-start font-medium text-primaria underline underline-offset-4">
              {todas ? 'Mostrar menos' : `Ver todas (${itens.length})`}
            </button>
          )}
        </section>
      </div>
    </div>
  )
}

/**
 * Cada mês com o que foi aplicado menos o resgatado, uma barra do tamanho desse líquido e o acumulado.
 * Resgate líquido aparece por escrito, não só pela cor. Mostra os mais recentes primeiro, como as movimentações.
 */
function MesAMes({ meses }: { meses: ResumoMensal[] }) {
  const [todos, setTodos] = useState(false)
  const recentes = meses.toReversed()
  const visiveis = todos ? recentes : recentes.slice(0, POR_VEZ)

  return (
    <section aria-label="Investimentos por mês" className={cartao}>
      <h2 className={tituloDoCartao}>Mês a mês</h2>
      <ul className="flex flex-col">
        {visiveis.map((m) => {
          const liquido = m.investimentos.aplicado - m.investimentos.resgatado
          const resgatou = liquido < 0
          return (
            <li
              key={`${m.ano}-${m.mes}`}
              aria-label={formatarMesCurto(m.ano, m.mes)}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-t border-borda py-3 first:border-0"
            >
              <span className="flex min-w-0 flex-col">
                <span className="font-medium capitalize">{formatarMesCurto(m.ano, m.mes)}</span>
                <span className="text-sm text-texto-suave tabular-nums">acumulado {formatarMoeda(m.investimentos.aplicadoAcumulado)}</span>
              </span>
              <span className="flex flex-col items-end tabular-nums">
                <span className={`font-semibold ${liquido === 0 ? 'text-texto-suave' : ''}`}>
                  {liquido === 0 ? '—' : formatarMoeda(Math.abs(liquido))}
                </span>
                <span className="text-sm text-texto-suave">{liquido === 0 ? 'sem movimento' : resgatou ? 'resgatou' : 'aplicou'}</span>
              </span>
            </li>
          )
        })}
      </ul>
      {recentes.length > POR_VEZ && (
        <button type="button" onClick={() => setTodos(!todos)} className="self-start font-medium text-primaria underline underline-offset-4">
          {todos ? 'Mostrar menos' : `Ver todos (${recentes.length})`}
        </button>
      )}
    </section>
  )
}

function Movimentacao({ item }: { item: ItemDasMovimentacoes }) {
  if (item.tipo === 'troca') {
    return (
      <li className="flex items-center gap-3 border-b border-borda py-3 last:border-0">
        <span className="icone-da-lista bg-fundo">
          <ArrowLeftRight aria-hidden className="size-4 opacity-70" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span>Troca entre investimentos</span>
          <span className="text-sm text-texto-suave">
            {formatarData(item.data)} · {item.quantidade} movimentações no mesmo dia
          </span>
        </span>
        <span className="font-semibold whitespace-nowrap tabular-nums">
          {formatarMoedaComSinal(item.liquido, item.liquido > 0 ? 'entrada' : 'saida')}
        </span>
      </li>
    )
  }
  const t = item.transacao
  const voltou = t.valor > 0
  const Icone = voltou ? ArrowDownLeft : ArrowUpRight
  return (
    <li className="flex items-center gap-3 border-b border-borda py-3 last:border-0">
      <span className="icone-da-lista bg-fundo">
        <Icone aria-hidden className="size-4 opacity-70" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate" title={t.descricao}>
          {t.descricao}
        </span>
        <span className="text-sm text-texto-suave">
          {formatarData(t.data)} · {voltou ? 'Voltou para a conta' : 'Saiu da conta'}
        </span>
      </span>
      <span className={`font-semibold whitespace-nowrap tabular-nums ${voltou ? 'text-entrada' : ''}`}>
        {formatarMoedaComSinal(t.valor, voltou ? 'entrada' : 'saida')}
      </span>
    </li>
  )
}
