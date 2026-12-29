import { ExternalLink, Pencil, Trash2 } from 'lucide-react'
import { lazy, Suspense, useId, useState } from 'react'
import { Dialogo, formatarData, formatarMoeda, formatarMoedaComSinal, lerValor, valorParaCampo } from '../../shared'
import type { Carteira } from '../import'
import { Ganho } from './Ganho'
import { ativosComCor, classes, paginaDoAtivo, valoresDaCarteira, type AtivoComCor } from './investimentos'

// O Recharts só baixa quando há gráfico para mostrar.
const RoscaDosAtivos = lazy(() => import('./GraficoDeInvestimentos').then((m) => ({ default: m.RoscaDosAtivos })))

type Props = {
  carteira: Carteira
  /** Só na conta, onde a posição da B3 fica guardada. */
  aoApagarPosicao?: () => void
  /** Preço médio na bolsa, total aplicado na renda fixa; nulo volta ao que os arquivos dizem. */
  aoInformarCusto?: (chave: string, valor: number | null) => void
}

/** Poucos, para a lista não passar da altura da rosca; o resto abre em tela cheia. */
const ATIVOS_POR_CLASSE = 2

const porcento = (valor: number) => `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
const parteDe = (parte: number, total: number) => porcento(total > 0 ? (parte / total) * 100 : 0)

/** A rosca e os maiores ativos de cada classe, com quanto cada um rendeu. */
export function OndeEstaODinheiro({ carteira, aoApagarPosicao, aoInformarCusto }: Props) {
  const [aberta, setAberta] = useState(false)
  const [emFoco, setEmFoco] = useState<string | null>(null)
  const ativos = ativosComCor(carteira)
  const { valor } = carteira
  const cabeTudo = classes.every((c) => ativos.filter((a) => a.classe === c.classe).length <= ATIVOS_POR_CLASSE)

  return (
    <section aria-label="Onde está o dinheiro" className="flex min-w-0 flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="titulo-do-cartao">Onde está o dinheiro</h2>
        {valor && aoApagarPosicao && (
          <button
            type="button"
            aria-label="Apagar posição"
            title="Apagar posição"
            onClick={aoApagarPosicao}
            className="-my-2 -mr-2 grid size-10 shrink-0 place-items-center rounded-full text-texto-suave transition-colors hover:bg-fundo hover:text-texto"
          >
            <Trash2 aria-hidden className="size-4" />
          </button>
        )}
      </div>
      {ativos.length === 0 ? (
        <p className="text-texto-suave">Nenhum investimento reconhecido neste extrato.</p>
      ) : (
        <div className="grid items-center gap-6 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-10 lg:gap-16">
          <RoscaDaCarteira carteira={carteira} emFoco={emFoco} aoFocar={setEmFoco} />
          <div className="flex min-w-0 flex-col gap-6">
            <Classes carteira={carteira} ativos={ativos} porClasse={ATIVOS_POR_CLASSE} aoFocar={setEmFoco} />
            {(valor || !cabeTudo) && (
              <button type="button" onClick={() => setAberta(true)} className="self-start font-medium text-primaria underline underline-offset-4">
                Ver todos ({ativos.length})
              </button>
            )}
          </div>
        </div>
      )}
      {!valor && (
        <p className="text-sm text-texto-suave">
          O que foi aplicado menos o que voltou, sem cotação nem rendimento: o extrato não traz esses dados.
          {aoApagarPosicao && ' Para ver quanto vale hoje, inclua o Excel de posição da Área do Investidor da B3.'}
        </p>
      )}
      {aberta && <TodosOsInvestimentos carteira={carteira} aoInformarCusto={aoInformarCusto} aoFechar={() => setAberta(false)} />}
    </section>
  )
}

/** Tela cheia, como o assistente: a rosca e o resumo de um lado, todos os ativos do outro. No celular, um embaixo do outro. */
function TodosOsInvestimentos({ carteira, aoInformarCusto, aoFechar }: Pick<Props, 'carteira' | 'aoInformarCusto'> & { aoFechar: () => void }) {
  const [emFoco, setEmFoco] = useState<string | null>(null)
  const { valor } = carteira
  const semDados = valor?.ativos.filter((a) => !a.soNoExtrato && !a.rendimento) ?? []
  const faltaNaBolsa = semDados.some((a) => a.classe === 'RendaVariavel')
  return (
    <Dialogo rotulo="Todos os investimentos" aoFechar={aoFechar} entrada="baixo" telaCheia className="" cabecalho={<h2 className="text-lg font-semibold tracking-tight">Todos os investimentos</h2>}>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain md:grid md:grid-cols-[18rem_minmax(0,1fr)] md:overflow-hidden lg:grid-cols-[22rem_minmax(0,1fr)]">
        <aside aria-label="Resumo da carteira" className="flex flex-col gap-6 border-b border-borda bg-superficie p-4 sm:p-6 md:overflow-y-auto md:border-r md:border-b-0">
          <RoscaDaCarteira carteira={carteira} emFoco={emFoco} aoFocar={setEmFoco} />
          {valor && (
            <div className="flex flex-col gap-3 text-sm text-texto-suave">
              <p>Valores da posição da B3 de {formatarData(valor.data)}, antes do imposto. Eles só mudam quando você inclui um arquivo novo.</p>
              {semDados.length > 0 && aoInformarCusto && (
                <p>
                  Falta saber quanto {semDados.length === 1 ? 'custou 1 ativo' : `custaram ${semDados.length} ativos`}.
                  {faltaNaBolsa && ' Para a bolsa, inclua o Excel de Negociação da Área do Investidor.'} Dá para informar o valor na linha do ativo.
                </p>
              )}
            </div>
          )}
        </aside>
        <div className="px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-6 md:overflow-y-auto md:overscroll-contain">
          <div className="mx-auto flex max-w-4xl flex-col gap-8">
            <Classes carteira={carteira} ativos={ativosComCor(carteira)} aoFocar={setEmFoco} aoInformarCusto={aoInformarCusto} />
          </div>
        </div>
      </div>
    </Dialogo>
  )
}

function RoscaDaCarteira(props: { carteira: Carteira; emFoco: string | null; aoFocar: (chave: string | null) => void }) {
  return (
    <Suspense fallback={<div aria-hidden className="esqueleto mx-auto aspect-square w-full max-w-60 rounded-full" />}>
      <RoscaDosAtivos {...props} />
    </Suspense>
  )
}

type PropsDasClasses = Pick<Props, 'carteira' | 'aoInformarCusto'> & {
  ativos: AtivoComCor[]
  /** Sem ele, mostra todos, um por linha e com os detalhes do rendimento. */
  porClasse?: number
  aoFocar: (chave: string | null) => void
}

function Classes({ carteira, ativos, porClasse, aoFocar, aoInformarCusto }: PropsDasClasses) {
  const totais = valoresDaCarteira(carteira)
  const rendimentos = { rendaFixa: carteira.valor?.rendimentoFixa, rendaVariavel: carteira.valor?.rendimentoVariavel }
  const completa = porClasse === undefined
  return classes.map((c) => {
    const daClasse = ativos.filter((a) => a.classe === c.classe)
    const rendimento = rendimentos[c.chave]
    if (daClasse.length === 0) return null
    return (
      <section key={c.chave} aria-label={c.rotulo} className="flex flex-col gap-2">
        <h3 className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
          <span aria-hidden className="size-2.5 rounded-full" style={{ background: c.cor }} />
          <span className="font-semibold">{c.rotulo}</span>
          <span className="text-sm text-texto-suave">{parteDe(totais[c.chave], totais.total)}</span>
          <span className="ml-auto flex flex-wrap items-baseline justify-end gap-x-3">
            {rendimento && (
              <span className="text-sm">
                <Ganho ganho={rendimento.ganho} percentual={rendimento.percentual} />
                {rendimento.semDados > 0 && <span className="text-texto-suave"> em {daClasse.filter((a) => a.rendimento).length} de {daClasse.length}</span>}
              </span>
            )}
            <span className="font-semibold">{formatarMoeda(totais[c.chave])}</span>
          </span>
        </h3>
        <ul className={`grid grid-cols-[minmax(0,1fr)] gap-x-8 ${completa ? '' : 'lg:grid-cols-2'}`}>
          {daClasse.slice(0, porClasse).map((a) => (
            <LinhaDoAtivo key={a.id} ativo={a} total={totais.total} comPosicao={Boolean(carteira.valor)} completa={completa} aoFocar={aoFocar} aoInformarCusto={aoInformarCusto} />
          ))}
        </ul>
      </section>
    )
  })
}

type PropsDaLinha = Pick<PropsDasClasses, 'aoFocar' | 'aoInformarCusto'> & { ativo: AtivoComCor; total: number; comPosicao: boolean; completa: boolean }

/** O nome inteiro do ativo com código fica no `title`, e o código abre a página dele no Investidor10. */
function LinhaDoAtivo({ ativo: a, total, comPosicao, completa, aoFocar, aoInformarCusto }: PropsDaLinha) {
  const [editando, setEditando] = useState(false)
  const pagina = paginaDoAtivo(a)
  const r = a.rendimento
  const naBolsa = a.classe === 'RendaVariavel'
  const nome = a.codigo ?? a.nome
  const oQueInformar = naBolsa ? 'preço médio' : 'valor aplicado'
  const informar = !completa || a.soNoExtrato || !a.chave ? undefined : aoInformarCusto
  const detalhes = [
    a.codigo && a.quantidade !== null && `${a.quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 8 })} un.`,
    a.vencimento && `vence ${formatarData(a.vencimento)}`,
    comPosicao && a.soNoExtrato && 'valor aplicado, fora da B3',
    parteDe(a.valor, total),
  ].filter(Boolean)
  const doCusto = completa && r && [
    r.precoMedio ? `pagou em média ${formatarMoeda(r.precoMedio)}` : `aplicou ${formatarMoeda(r.aplicado)}`,
    r.desde && `desde ${formatarData(r.desde)}`,
    r.informado && 'informado por você',
    r.proventos > 0 && `${formatarMoeda(r.proventos)} em proventos: ${formatarMoedaComSinal(r.comProventos, r.comProventos < 0 ? 'saida' : 'entrada')} somando os dois`,
  ].filter(Boolean)

  return (
    <li
      title={a.codigo ? a.nome : undefined}
      onPointerEnter={() => aoFocar(a.id)}
      onPointerLeave={() => aoFocar(null)}
      className="flex flex-col gap-3 border-t border-borda py-2"
    >
      <div className="flex items-center justify-between gap-4">
        <span className="flex min-w-0 items-baseline gap-2">
          <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: a.cor }} />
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
              <span className="leading-snug wrap-anywhere">{nome}</span>
            )}
            <span className="text-sm text-texto-suave tabular-nums">{detalhes.join(' · ')}</span>
            {doCusto && <span className="text-sm text-texto-suave tabular-nums">{doCusto.join(' · ')}</span>}
            {informar && !r && !editando && (
              <button type="button" onClick={() => setEditando(true)} aria-label={`Informar ${oQueInformar} de ${nome}`} className="self-start text-sm font-medium text-primaria underline underline-offset-4">
                Informar {oQueInformar}
              </button>
            )}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          <span className="flex flex-col items-end">
            <span className="font-medium whitespace-nowrap tabular-nums">{formatarMoeda(a.valor)}</span>
            {r && <Ganho className="text-sm" ganho={r.ganho} percentual={r.percentual} />}
          </span>
          {informar && r && (
            <button
              type="button"
              aria-label={`Corrigir ${oQueInformar} de ${nome}`}
              title={`Corrigir ${oQueInformar}`}
              aria-expanded={editando}
              onClick={() => setEditando(!editando)}
              className="grid size-10 shrink-0 place-items-center rounded-full text-texto-suave transition-colors hover:bg-superficie hover:text-texto"
            >
              <Pencil aria-hidden className="size-4" />
            </button>
          )}
        </span>
      </div>
      {informar && editando && (
        <FormularioDoCusto
          rotulo={naBolsa ? 'Preço médio (R$)' : 'Total aplicado (R$)'}
          inicial={r ? (r.precoMedio ?? r.aplicado) : null}
          aoGuardar={(valor) => {
            setEditando(false)
            informar(a.chave!, valor)
          }}
          aoCancelar={() => setEditando(false)}
          podeApagar={Boolean(r?.informado)}
        />
      )}
    </li>
  )
}

type PropsDoFormulario = { rotulo: string; inicial: number | null; aoGuardar: (valor: number | null) => void; aoCancelar: () => void; podeApagar: boolean }

/** `podeApagar`: já existe um valor informado, e apagar volta ao que os arquivos dizem. */
function FormularioDoCusto({ rotulo, inicial, aoGuardar, aoCancelar, podeApagar }: PropsDoFormulario) {
  const [texto, setTexto] = useState(valorParaCampo(inicial))
  const id = useId()
  const valor = lerValor(texto)
  const secundario = 'h-11 px-2 text-sm font-medium text-texto-suave transition-colors hover:text-texto'
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (valor > 0) aoGuardar(valor)
      }}
      className="flex flex-wrap items-end gap-2 pb-2 pl-4"
    >
      <div className="flex w-44 flex-col gap-1">
        <label htmlFor={id} className="text-sm text-texto-suave">
          {rotulo}
        </label>
        <input
          id={id}
          autoFocus
          inputMode="decimal"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className="h-11 w-full rounded-full border border-borda bg-fundo px-4 tabular-nums outline-none focus:border-primaria focus:ring-2 focus:ring-primaria/30"
        />
      </div>
      <button type="submit" disabled={!(valor > 0)} className="h-11 rounded-full bg-primaria px-4 text-sm font-semibold text-primaria-texto transition-opacity hover:opacity-90 disabled:opacity-50">
        Guardar
      </button>
      <button type="button" onClick={aoCancelar} className={secundario}>
        Cancelar
      </button>
      {podeApagar && (
        <button type="button" onClick={() => aoGuardar(null)} className={secundario}>
          Apagar o que informei
        </button>
      )}
    </form>
  )
}
