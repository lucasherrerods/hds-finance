import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Coins, Flame, PiggyBank, Trophy, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { lazy, Suspense, useId, useState } from 'react'
import { formatarData, formatarMesCurto, formatarMoeda, formatarMoedaComSinal } from '../../shared'
import type { Carteira, ResumoMensal, TransacaoCategorizada } from '../import'
import { Abas } from './Abas'
import {
  agruparTrocas,
  proventosDoPeriodo,
  type PeriodoDosProventos,
  classes,
  META_MENSAL,
  movimentacoesDeInvestimento,
  resumoDosInvestimentos,
  sequenciaDeAplicacao,
  totaisDaCarteira,
  type ItemDasMovimentacoes,
} from './investimentos'

// O Recharts só baixa quando há gráfico para mostrar.
const graficos = () => import('./GraficoDeInvestimentos')
const RoscaDasClasses = lazy(() => graficos().then((m) => ({ default: m.RoscaDasClasses })))
const EvolucaoDasClasses = lazy(() => graficos().then((m) => ({ default: m.EvolucaoDasClasses })))

const POR_VEZ = 8

const carteiraVazia: Carteira = { produtos: [], porMes: [], proventos: [], totalDeProventos: 0 }

const Espera = ({ altura }: { altura: string }) => <div aria-hidden className={`${altura} esqueleto rounded-2xl`} />

const cartao = 'flex min-w-0 flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6'
const tituloDoCartao = 'text-sm font-medium tracking-wider text-texto-suave uppercase'

type Props = { meses: ResumoMensal[]; transacoes: TransacaoCategorizada[]; carteira?: Carteira }

/** Onde o dinheiro está (renda fixa e variável, por produto), os proventos, a evolução e as movimentações. */
export function InvestimentosDoPeriodo({ meses, transacoes, carteira = carteiraVazia }: Props) {
  const [todas, setTodas] = useState(false)
  const resumo = resumoDosInvestimentos(meses)
  const totais = totaisDaCarteira(carteira)
  const itens = agruparTrocas(movimentacoesDeInvestimento(transacoes))
  const visiveis = todas ? itens : itens.slice(0, POR_VEZ)
  const maior = resumo.maiorAplicacao

  return (
    <div className="flex flex-col gap-8">
      <section
        aria-label="Aplicado hoje"
        className="flex flex-col items-center gap-2 rounded-2xl border border-borda bg-linear-to-b from-primaria-suave to-superficie px-6 py-8 text-center"
      >
        <span className="flex items-center gap-2 text-texto-suave">
          <PiggyBank aria-hidden className="size-4 opacity-70" />
          Aplicado hoje
        </span>
        <span className="text-4xl leading-tight font-bold tracking-[-0.03em] tabular-nums sm:text-5xl">{formatarMoeda(totais.total)}</span>
        <span className="max-w-[48ch] text-texto-suave">
          {resumo.taxaDeInvestimento !== null
            ? `${resumo.taxaDeInvestimento.toLocaleString('pt-BR')}% do que entrou no período foi guardado.`
            : 'Somando renda fixa e variável.'}
        </span>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-label="Onde está o dinheiro" className={cartao}>
          <h2 className={tituloDoCartao}>Onde está o dinheiro</h2>
          {carteira.produtos.length === 0 ? (
            <p className="text-texto-suave">Nenhum investimento reconhecido neste extrato.</p>
          ) : (
            <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,14rem)_1fr]">
              <Suspense fallback={<Espera altura="mx-auto aspect-square w-full max-w-60 rounded-full" />}>
                <RoscaDasClasses carteira={carteira} />
              </Suspense>
              <ListaDeProdutos carteira={carteira} />
            </div>
          )}
          <p className="text-sm text-texto-suave">O que foi aplicado menos o que voltou, sem cotação nem rendimento: o extrato não traz esses dados.</p>
        </section>

        <div className="grid grid-cols-2 gap-4 content-start">
          <SequenciaDeAplicacao meses={meses} />
          <Numero
            rotulo="Maior aplicação"
            icone={Trophy}
            valor={maior ? formatarMoeda(maior.valor) : '—'}
            detalhe={maior ? formatarMesCurto(maior.ano, maior.mes) : undefined}
          />
          <Proventos carteira={carteira} referencia={meses.at(-1)} />
        </div>
      </div>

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
  const maior = Math.max(1, ...recentes.map((m) => Math.abs(m.investimentos.aplicado - m.investimentos.resgatado)))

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
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-t border-borda py-3 first:border-0"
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
              <span aria-hidden className="col-span-2 h-1.5 overflow-hidden rounded-full bg-fundo">
                <span
                  className={`block h-full rounded-full ${resgatou ? 'bg-texto-suave/50' : 'bg-primaria'}`}
                  style={{ width: `${(Math.abs(liquido) / maior) * 100}%` }}
                />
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

function ListaDeProdutos({ carteira }: { carteira: Carteira }) {
  return (
    <ul className="flex flex-col gap-4">
      {classes.map((c) => {
        const daClasse = carteira.produtos.filter((p) => p.classe === c.classe && p.aplicado > 0)
        if (daClasse.length === 0) return null
        return (
          <li key={c.chave} className="flex flex-col gap-2">
            <span className="flex items-center gap-2 text-sm font-medium">
              <span aria-hidden className="size-2.5 rounded-full" style={{ background: c.cor }} />
              {c.rotulo}
            </span>
            <ul className="flex flex-col">
              {daClasse.map((p) => (
                <li key={p.nome} className="flex items-center justify-between gap-4 border-b border-borda py-2 last:border-0">
                  <span>{p.nome}</span>
                  <span className="font-semibold whitespace-nowrap tabular-nums">{formatarMoeda(p.aplicado)}</span>
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ul>
  )
}

const periodosDosProventos: { chave: PeriodoDosProventos; rotulo: string }[] = [
  { chave: 'mes', rotulo: 'Mês' },
  { chave: 'ano', rotulo: 'Ano' },
  { chave: 'todos', rotulo: 'Todos' },
]

/** Rendimentos e dividendos pagos pela B3 no mês, no ano ou em todo o histórico, do ativo que mais pagou para o que menos pagou. */
function Proventos({ carteira, referencia }: { carteira: Carteira; referencia?: { ano: number; mes: number } }) {
  const [periodo, setPeriodo] = useState<PeriodoDosProventos>('mes')
  const idDoPainel = useId()
  const ultimo = carteira.proventos.at(-1)?.data
  const base = referencia ?? (ultimo ? { ano: Number(ultimo.slice(0, 4)), mes: Number(ultimo.slice(5, 7)) } : { ano: 0, mes: 0 })
  const { total, porAtivo } = proventosDoPeriodo(carteira.proventos, periodo, base)
  const maior = porAtivo[0]?.valor ?? 0
  return (
    <section aria-label="Proventos" className={`col-span-2 ${cartao}`}>
      <span className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-2 text-sm text-texto-suave">
          <Coins aria-hidden className="size-4 opacity-70" />
          Proventos recebidos
        </span>
        <span className="text-lg font-semibold tracking-tight text-entrada tabular-nums sm:text-2xl">{formatarMoeda(total)}</span>
      </span>
      <Abas
        rotulo="Período dos proventos"
        abas={periodosDosProventos}
        selecionada={periodo}
        aoSelecionar={(chave) => setPeriodo(chave as PeriodoDosProventos)}
        idDoPainel={idDoPainel}
      />
      <div id={idDoPainel} role="tabpanel">
        {porAtivo.length === 0 ? (
          <p className="text-sm text-texto-suave">Nenhum rendimento ou dividendo da B3 nesse período.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {porAtivo.map((p) => (
              <li key={p.ativo} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-3 text-sm">
                <span className="font-medium">{p.ativo}</span>
                <span aria-hidden className="h-2 overflow-hidden rounded-full bg-fundo">
                  <span className="block h-full rounded-full bg-entrada" style={{ width: `${Math.max((p.valor / maior) * 100, 2)}%` }} />
                </span>
                <span className="tabular-nums">{formatarMoeda(p.valor)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

function Movimentacao({ item }: { item: ItemDasMovimentacoes }) {
  if (item.tipo === 'troca') {
    return (
      <li className="flex items-center gap-3 border-b border-borda py-3 last:border-0">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-fundo">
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
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-fundo">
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

function SequenciaDeAplicacao({ meses }: { meses: ResumoMensal[] }) {
  const { atual, recorde } = sequenciaDeAplicacao(meses)
  const acesa = atual > 0
  return (
    <div role="group" aria-label="Sequência de aplicação" className="flex min-w-0 flex-col gap-2 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
      <span className="flex items-center gap-2 text-sm text-texto-suave">
        <motion.span
          aria-hidden
          className={`inline-flex ${acesa ? 'text-calor-4' : 'opacity-40'}`}
          animate={acesa ? { scale: [1, 1.15, 1], rotate: [0, -6, 4, 0] } : undefined}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <Flame className="size-4" />
        </motion.span>
        Sequência
      </span>
      <span className="text-lg font-semibold tracking-tight tabular-nums sm:text-2xl">
        {atual} {atual === 1 ? 'mês' : 'meses'}
      </span>
      <span className="text-sm text-texto-suave">
        seguidos aplicando {formatarMoeda(META_MENSAL)}+{recorde > atual && ` · recorde ${recorde}`}
      </span>
    </div>
  )
}

type NumeroProps = { rotulo: string; icone: LucideIcon; valor: string; detalhe?: string }

function Numero({ rotulo, icone: Icone, valor, detalhe }: NumeroProps) {
  return (
    <div role="group" aria-label={rotulo} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
      <span className="flex items-center gap-2 text-sm text-texto-suave">
        <Icone aria-hidden className="size-4 shrink-0 opacity-70" />
        {rotulo}
      </span>
      <span className="text-lg font-semibold tracking-tight tabular-nums sm:text-2xl">{valor}</span>
      {detalhe && <span className="text-sm text-texto-suave">{detalhe}</span>}
    </div>
  )
}
