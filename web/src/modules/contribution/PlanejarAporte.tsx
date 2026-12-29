import { LockOpen, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Dialogo, Esqueleto, formatarData, formatarMes, formatarMoeda } from '../../shared'
import { Abas } from '../dashboard'
import { guardarMetas, guardarPlano, RENDA_FIXA, simularAporte, type CompraDoAporte, type PedidoDeAporte, type Simulacao } from './api'
import { CampoNumerico } from './CampoNumerico'
import { ExplicarPlano } from './ExplicarPlano'
import { PlanosGuardados } from './PlanosGuardados'

const abas = [
  { chave: 'planejar', rotulo: 'Planejar' },
  { chave: 'guardados', rotulo: 'Guardados' },
]

const cartao = 'flex min-w-0 flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6'

const porcento = (valor: number) => `${valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

type Props = { aoFechar: () => void; avisar?: (mensagem: string) => void }

/** Só na conta: quanto investir no mês e como repartir. Só planeja; a compra a pessoa faz na corretora. */
export function PlanejarAporte({ aoFechar, avisar }: Props) {
  const [aba, setAba] = useState('planejar')
  const idDoPainel = useId()
  return (
    <Dialogo rotulo="Planejar aporte" aoFechar={aoFechar} entrada="baixo" telaCheia className="" cabecalho={<h2 className="text-lg font-semibold tracking-tight">Planejar aporte</h2>}>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 sm:gap-6">
          <Abas rotulo="Aporte" abas={abas} selecionada={aba} aoSelecionar={setAba} idDoPainel={idDoPainel} />
          <div id={idDoPainel} role="tabpanel" aria-label={abas.find((a) => a.chave === aba)!.rotulo}>
            {aba === 'planejar' ? (
              <Plano
                aoGuardar={() => {
                  avisar?.('Plano guardado.')
                  setAba('guardados')
                }}
              />
            ) : (
              <PlanosGuardados />
            )}
          </div>
        </div>
      </div>
    </Dialogo>
  )
}

function Plano({ aoGuardar }: { aoGuardar: () => void }) {
  const [pedido, setPedido] = useState<PedidoDeAporte>({})
  const [simulacao, setSimulacao] = useState<Simulacao | null>(null)
  const [calculando, setCalculando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [recado, setRecado] = useState<string | null>(null)
  const [motivo, setMotivo] = useState('')
  const [guardando, setGuardando] = useState(false)
  // A resposta que chega atrasada não pode apagar a mais nova.
  const ultima = useRef(0)
  // O último pedido feito, mesmo sem resposta: duas mudanças seguidas se somam. `aceito` é o que está na tela.
  const feito = useRef<PedidoDeAporte>({})
  const aceito = useRef<PedidoDeAporte>({})

  // O pedido só muda quando a api aceita: um valor recusado volta ao que era.
  const simular = useCallback(async (novo: PedidoDeAporte) => {
    const vez = ++ultima.current
    feito.current = novo
    setCalculando(true)
    setRecado(null)
    const r = await simularAporte(novo)
    if (vez !== ultima.current) return
    setCalculando(false)
    setErro(r.ok ? null : r.mensagem)
    if (!r.ok) {
      feito.current = aceito.current
      return
    }
    aceito.current = novo
    setPedido(novo)
    setSimulacao(r.dados)
  }, [])

  useEffect(() => {
    void simular({})
  }, [simular])

  if (!simulacao)
    return erro ? (
      <p role="alert" className="text-texto-suave">
        {erro}
      </p>
    ) : (
      <Esqueleto className="h-96 rounded-2xl" />
    )

  const s = simulacao
  const metasDaBolsa = Object.fromEntries(s.compras.filter((c) => c.chave !== RENDA_FIXA).map((c) => [c.chave, c.meta]))
  const mexeu = Object.keys(pedido).length > 0

  const mudar = (mudanca: (p: PedidoDeAporte) => PedidoDeAporte) => void simular({ ...feito.current, ...mudanca(feito.current) })
  const travar = (chave: string, valor: number) => mudar((p) => ({ travados: { ...p.travados, [chave]: valor } }))
  const soltar = (chave: string) => mudar((p) => ({ travados: Object.fromEntries(Object.entries(p.travados ?? {}).filter(([c]) => c !== chave)) }))

  async function salvarMetas() {
    const r = await guardarMetas(s.percentual, metasDaBolsa)
    setErro(r.ok ? null : r.mensagem)
    setRecado(r.ok ? 'Metas guardadas para os próximos meses.' : null)
  }

  async function salvarPlano() {
    setGuardando(true)
    const r = await guardarPlano({ ...pedido, aporte: s.aporte, percentual: s.percentual, metas: metasDaBolsa }, motivo)
    setGuardando(false)
    if (r.ok) aoGuardar()
    else setErro(r.mensagem)
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-4 sm:gap-6">
        <section aria-label="Quanto investir" className={cartao}>
          <div className="grid grid-cols-2 gap-4">
            <CampoNumerico rotulo="Aporte do mês (R$)" valor={s.aporte} aoMudar={(aporte) => mudar(() => ({ aporte }))} />
            <CampoNumerico
              rotulo="% das entradas"
              valor={s.percentual}
              aoMudar={(percentual) => mudar(() => ({ percentual, aporte: undefined }))}
            />
          </div>
          <p className="max-w-[60ch] text-texto-suave tabular-nums">{fraseDaBase(s)}</p>
          {s.livre !== null && (
            <p className={`max-w-[60ch] tabular-nums ${s.aporte > s.livre ? 'text-atencao' : 'text-texto-suave'}`}>
              {s.aporte > s.livre
                ? `Passa do que o mês ainda deixa livre: ${formatarMoeda(s.livre)}, já sem as contas recorrentes que faltam.`
                : `O mês ainda deixa ${formatarMoeda(s.livre)} livres; com este aporte, sobram ${formatarMoeda(s.livre - s.aporte)}.`}
            </p>
          )}
        </section>

        <section aria-label="Como repartir" aria-busy={calculando} className={cartao}>
          <div className="flex min-h-10 flex-wrap items-center justify-between gap-2">
            <h3 className="titulo-do-cartao">Como repartir</h3>
            {mexeu && (
              <button type="button" onClick={() => void simular({})} className="flex min-h-10 items-center gap-2 text-sm text-texto-suave hover:text-texto">
                <RotateCcw aria-hidden className="size-4 opacity-70" />
                Recomeçar
              </button>
            )}
          </div>
          <p className="max-w-[60ch] text-sm text-texto-suave">
            Recebe mais quem está mais longe da sua meta. Mude o que quiser: a compra que você escolher fica presa, e o resto se reparte de novo. Carteira pela posição da B3 de {formatarData(s.dataDaPosicao)}.
          </p>
          <ul className="flex flex-col">
            {s.compras.map((c) => (
              <Compra
                key={c.chave}
                compra={c}
                corrigido={pedido.precos?.[c.chave] !== undefined}
                aoTravar={(valor) => travar(c.chave, valor)}
                aoSoltar={() => soltar(c.chave)}
                aoMudarMeta={(meta) => mudar((p) => ({ metas: { ...(p.metas ?? metasDaBolsa), [c.chave]: meta } }))}
                aoMudarPreco={(preco) => mudar((p) => ({ precos: { ...p.precos, [c.chave]: preco } }))}
              />
            ))}
          </ul>
          <p className={`flex justify-between gap-4 font-semibold tabular-nums ${s.sobra < 0 ? 'text-saida' : ''}`}>
            <span>{s.sobra < 0 ? 'Passou do aporte em' : 'Sobra sem destino'}</span>
            <span>{formatarMoeda(Math.abs(s.sobra))}</span>
          </p>
          {pedido.metas && (
            <button type="button" onClick={() => void salvarMetas()} className="min-h-11 self-start rounded-full border border-borda px-4 text-sm font-medium transition-colors hover:border-primaria">
              Usar estas metas todo mês
            </button>
          )}
          <p role="status" className="text-sm text-texto-suave empty:hidden">
            {calculando ? 'Refazendo as contas…' : recado}
          </p>
          {erro && (
            <p role="alert" className="text-saida">
              {erro}
            </p>
          )}
        </section>

        <section aria-label="Guardar o plano" className={cartao}>
          <label className="flex flex-col gap-2">
            <span className="titulo-do-cartao">Por que você decidiu assim? (opcional)</span>
            <textarea
              value={motivo}
              maxLength={500}
              rows={3}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="No mês que vem, dá para comparar com o que aconteceu."
              className="w-full resize-none rounded-xl border border-borda bg-fundo px-4 py-3 outline-none focus:border-primaria focus:ring-2 focus:ring-primaria/30"
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-[48ch] text-sm text-texto-suave">Isto só guarda o plano. A compra você faz na sua corretora.</p>
            <button
              type="button"
              disabled={guardando || calculando || s.sobra < 0 || s.compras.every((c) => c.compra === 0)}
              onClick={() => void salvarPlano()}
              className="min-h-11 rounded-full bg-primaria px-6 font-semibold text-primaria-texto transition-opacity disabled:opacity-50"
            >
              {guardando ? 'Guardando…' : 'Guardar plano'}
            </button>
          </div>
        </section>
      </div>
      <ExplicarPlano pedido={{ ...pedido, aporte: s.aporte }} codigos={s.compras.flatMap((c) => (c.codigo ? [c.codigo] : []))} />
    </div>
  )
}

function fraseDaBase({ sugerido, entradas, mesDaBase, percentual, aporte }: Simulacao) {
  if (sugerido === null || entradas === null || !mesDaBase) return 'Sem extrato para sugerir um valor: digite quanto você quer investir.'
  const [ano, mes] = mesDaBase.split('-').map(Number)
  const base = `${porcento(percentual)} das entradas de ${formatarMes(ano, mes)} (${formatarMoeda(entradas)})`
  return sugerido === aporte ? `Sugestão: ${base}.` : `A sugestão é ${formatarMoeda(sugerido)}: ${base}.`
}

type PropsDaCompra = {
  compra: CompraDoAporte
  corrigido: boolean
  aoTravar: (valor: number) => void
  aoSoltar: () => void
  aoMudarMeta: (meta: number) => void
  aoMudarPreco: (preco: number) => void
}

function Compra({ compra: c, corrigido, aoTravar, aoSoltar, aoMudarMeta, aoMudarPreco }: PropsDaCompra) {
  const fixa = c.chave === RENDA_FIXA
  const nome = c.codigo ?? c.nome
  return (
    <li aria-label={nome} className="flex flex-col gap-3 border-t border-borda py-4 first:border-0 first:pt-0">
      <div className="flex items-start justify-between gap-4">
        <span className="flex min-w-0 flex-col">
          <span className="font-semibold wrap-anywhere" title={c.nome}>
            {nome}
          </span>
          <span className="text-sm text-texto-suave tabular-nums">
            {porcento(c.percentualHoje)} da carteira → {porcento(c.percentualDepois)}
          </span>
        </span>
        <span className="flex flex-col items-end">
          <span className="font-semibold whitespace-nowrap tabular-nums">{formatarMoeda(c.compra)}</span>
          {c.travado && (
            <button type="button" aria-label={`Soltar ${nome}`} onClick={aoSoltar} className="flex min-h-8 items-center gap-1 text-sm text-primaria">
              <LockOpen aria-hidden className="size-4 opacity-70" />
              Soltar
            </button>
          )}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {fixa ? (
          <>
            <CampoNumerico rotulo="Valor (R$)" descricao="Valor em renda fixa" valor={c.compra} destaque={c.travado} aoMudar={aoTravar} />
            <p className="col-span-2 flex flex-col justify-end gap-1">
              <span className="text-sm text-texto-suave">Meta</span>
              <span className="flex h-11 items-center tabular-nums">{porcento(c.meta)}, o que falta para 100%</span>
            </p>
          </>
        ) : (
          <>
            <CampoNumerico rotulo="Cotas" descricao={`Cotas de ${nome}`} valor={c.quantidade} inteiro destaque={c.travado} aoMudar={aoTravar} />
            <CampoNumerico rotulo="Preço (R$)" descricao={`Preço de ${nome}`} valor={c.preco} destaque={corrigido} aoMudar={aoMudarPreco} />
            <CampoNumerico rotulo="Meta (%)" descricao={`Meta de ${nome}`} valor={c.meta} aoMudar={aoMudarMeta} />
          </>
        )}
      </div>
      {!fixa && !c.precoDaCotacao && (
        <p className="text-sm text-texto-suave">{c.preco === null ? 'Sem preço: digite um para poder comprar.' : 'Preço do arquivo da B3, não o de agora. Corrija se mudou.'}</p>
      )}
    </li>
  )
}
