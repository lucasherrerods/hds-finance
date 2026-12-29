import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ExternalLink, PiggyBank, Trash2 } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Dialogo, folhaNoCelular, formatarData, formatarMesCurto, formatarMoeda, formatarMoedaComSinal } from '../../shared'
import type { AtivoDaCarteira, Carteira, ResumoMensal, TransacaoCategorizada } from '../import'
import {
  agruparTrocas,
  ativosDaCarteira,
  classes,
  movimentacoesDeInvestimento,
  paginaDoAtivo,
  resumoDosInvestimentos,
  totaisDaCarteira,
  valoresDaCarteira,
  type ItemDasMovimentacoes,
} from './investimentos'
import { ProventosPorMes } from './ProventosPorMes'

// O Recharts só baixa quando há gráfico para mostrar.
const graficos = () => import('./GraficoDeInvestimentos')
const RoscaDasClasses = lazy(() => graficos().then((m) => ({ default: m.RoscaDasClasses })))
const EvolucaoDasClasses = lazy(() => graficos().then((m) => ({ default: m.EvolucaoDasClasses })))

const POR_VEZ = 8

const carteiraVazia: Carteira = { produtos: [], porMes: [], proventos: [], totalDeProventos: 0 }

const Espera = ({ altura }: { altura: string }) => <div aria-hidden className={`${altura} esqueleto rounded-2xl`} />

const cartao = 'flex min-w-0 flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6'
const tituloDoCartao = 'titulo-do-cartao'

type Props = { meses: ResumoMensal[]; transacoes: TransacaoCategorizada[]; carteira?: Carteira; /** Só na conta, onde a posição da B3 fica guardada. */ aoApagarPosicao?: () => void }

/** Onde o dinheiro está (renda fixa e variável, por produto), os proventos, a evolução e as movimentações. */
export function InvestimentosDoPeriodo({ meses, transacoes, carteira = carteiraVazia, aoApagarPosicao }: Props) {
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
        <span className="text-4xl leading-tight font-bold tracking-[-0.03em] tabular-nums sm:col-start-1 sm:text-6xl">{formatarMoeda(valoresDaCarteira(carteira).total)}</span>
        <span className="max-w-[48ch] text-texto-suave sm:pb-1">
          {valor
            ? `Pela posição da B3 de ${formatarData(valor.data)}. ${formatarMoeda(totais.total)} foram aplicados pela conta.`
            : resumo.taxaDeInvestimento !== null
            ? `${resumo.taxaDeInvestimento.toLocaleString('pt-BR')}% do que entrou no período foi guardado.`
            : 'Somando renda fixa e variável.'}
        </span>
      </section>

      <section aria-label="Onde está o dinheiro" className={cartao}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className={tituloDoCartao}>Onde está o dinheiro</h2>
          {valor && aoApagarPosicao && (
            <button type="button" onClick={aoApagarPosicao} className="flex items-center gap-2 text-sm text-texto-suave hover:text-texto">
              <Trash2 aria-hidden className="size-4 opacity-70" />
              Apagar posição
            </button>
          )}
        </div>
        {ativosDaCarteira(carteira).length === 0 ? (
          <p className="text-texto-suave">Nenhum investimento reconhecido neste extrato.</p>
        ) : (
          <div className="grid items-start gap-6 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-10 lg:gap-16">
            <Suspense fallback={<Espera altura="mx-auto aspect-square w-full max-w-60 rounded-full" />}>
              <RoscaDasClasses carteira={carteira} />
            </Suspense>
            <ListaDeProdutos carteira={carteira} porClasse={ATIVOS_POR_CLASSE} />
          </div>
        )}
        {!valor && (
          <p className="text-sm text-texto-suave">
            O que foi aplicado menos o que voltou, sem cotação nem rendimento: o extrato não traz esses dados.
            {aoApagarPosicao && ' Para ver quanto vale hoje, inclua o Excel de posição da Área do Investidor da B3.'}
          </p>
        )}
      </section>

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

/** Poucos, para a lista não passar da altura da rosca; o resto abre no modal. */
const ATIVOS_POR_CLASSE = 2

const porcento = (parte: number, total: number) => `${(total > 0 ? (parte / total) * 100 : 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

/** Sem `porClasse`, mostra todos. */
function ListaDeProdutos({ carteira, porClasse }: { carteira: Carteira; porClasse?: number }) {
  const [aberta, setAberta] = useState(false)
  const ativos = ativosDaCarteira(carteira)
  const totais = valoresDaCarteira(carteira)
  return (
    <div className="flex min-w-0 flex-col gap-6">
      {classes.map((c) => {
        const daClasse = ativos.filter((a) => a.classe === c.classe)
        if (daClasse.length === 0) return null
        return (
          <section key={c.chave} aria-label={c.rotulo} className="flex flex-col gap-2">
            <h3 className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
              <span aria-hidden className="size-2.5 rounded-full" style={{ background: c.cor }} />
              <span className="font-semibold">{c.rotulo}</span>
              <span className="text-sm text-texto-suave">{porcento(totais[c.chave], totais.total)}</span>
              <span className="ml-auto font-semibold">{formatarMoeda(totais[c.chave])}</span>
            </h3>
            <AtivosDaClasse ativos={daClasse.toSorted((a, b) => b.valor - a.valor).slice(0, porClasse)} total={totais.total} comPosicao={Boolean(carteira.valor)} />
          </section>
        )
      })}
      {porClasse !== undefined && classes.some((c) => ativos.filter((a) => a.classe === c.classe).length > porClasse) && (
        <button type="button" onClick={() => setAberta(true)} className="self-start font-medium text-primaria underline underline-offset-4">
          Ver todos ({ativos.length})
        </button>
      )}
      {aberta && (
        <Dialogo
          rotulo="Todos os investimentos"
          aoFechar={() => setAberta(false)}
          entrada="baixo"
          className={folhaNoCelular('sm:max-w-4xl')}
          cabecalho={<h2 className="text-lg font-semibold tracking-tight">Todos os investimentos</h2>}
        >
          <ListaDeProdutos carteira={carteira} />
        </Dialogo>
      )}
    </div>
  )
}

/** Os maiores primeiro, em duas colunas quando cabe. O nome inteiro do ativo com código fica no `title`, e o código abre a página dele no Investidor10. */
function AtivosDaClasse({ ativos, total, comPosicao }: { ativos: AtivoDaCarteira[]; total: number; comPosicao: boolean }) {
  return (
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-8 lg:grid-cols-2">
        {ativos.map((a, i) => {
          const pagina = paginaDoAtivo(a)
          const detalhes = [
            a.codigo && a.quantidade !== null && `${a.quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 8 })} un.`,
            a.vencimento && `vence ${formatarData(a.vencimento)}`,
            comPosicao && a.soNoExtrato && 'valor aplicado, fora da B3',
            porcento(a.valor, total),
          ].filter(Boolean)
          return (
            <li key={`${a.codigo ?? a.titulo ?? a.nome}-${i}`} title={a.codigo ? a.nome : undefined} className="flex items-center justify-between gap-4 border-t border-borda py-2">
              <span className="flex min-w-0 flex-col">
                {pagina ? (
                  <a
                    href={pagina}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${a.codigo} no Investidor10`}
                    className="flex items-center gap-1 self-start leading-snug transition-colors hover:text-primaria hover:underline"
                  >
                    {a.codigo}
                    <ExternalLink aria-hidden className="size-3.5 opacity-70" />
                  </a>
                ) : (
                  <span className="leading-snug wrap-anywhere">{a.codigo ?? a.nome}</span>
                )}
                <span className="text-sm text-texto-suave tabular-nums">{detalhes.join(' · ')}</span>
              </span>
              <span className="font-medium whitespace-nowrap tabular-nums">{formatarMoeda(a.valor)}</span>
            </li>
          )
        })}
      </ul>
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
