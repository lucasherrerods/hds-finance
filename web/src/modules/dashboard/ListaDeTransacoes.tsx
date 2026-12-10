import { ArrowDownLeft, ArrowUpRight, Clock, CreditCard, Equal, Eye, EyeOff, Hash, Search, SlidersHorizontal, Trash2, X, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { Fragment, useId, useState, type MouseEvent, type ReactNode } from 'react'
import { Dialogo, formatarData, formatarDiaEMes, formatarMoeda, formatarMoedaComSinal, IconeDoBanco, useTelaPequena } from '../../shared'
import type { GrupoDeCategoria, TransacaoCategorizada } from '../import'
import { totaisFiltrados, type Totais } from './intervalo'
import { IconeDaCategoria } from './IconeDaCategoria'
import { tomDaCategoria } from './iconesDeCategoria'
import { Seletor } from './Seletor'
import { Etiqueta } from './CategoriaDaTransacao'
import { DetalheDaTransacao } from './DetalheDaTransacao'
import { agruparPorDia } from './painel'
import { bancosDe, categoriasDe, filtrarTransacoes, temFiltro, type Filtros, type Ordem, type TipoDeFiltro } from './periodos'

/** Trocar a categoria e ocultar. Apagar só existe na área admin, onde há histórico guardado. */
export type EdicaoDoHistorico = {
  categorias: string[]
  /** Com os grupos, a lista de categorias vem separada por grupo. */
  grupos?: GrupoDeCategoria[]
  aoMudar: (transacao: TransacaoCategorizada, categoria: string) => void
  aoOcultar: (transacao: TransacaoCategorizada, oculta: boolean) => void
  aoApagar?: (transacao: TransacaoCategorizada) => void
  aoApagarMes?: (mes: { ano: number; mes: number }) => void
  /** Só na área admin: marca o gasto como recorrente, com o valor e o dia dele. */
  aoMarcarRecorrente?: (transacao: TransacaoCategorizada) => void
}

type Props = {
  transacoes: TransacaoCategorizada[]
  /** Vindo de outra aba, como Categorias: a lista já abre filtrada. */
  filtroInicial?: Partial<Filtros>
  /** Os números do período sem filtro, que vêm do fechamento da api quando o período é de meses inteiros. */
  totais: Totais
  /** "do mês" ou "no período". */
  sufixo?: string
  /** O seletor de período, que entra na mesma linha dos filtros. */
  periodo?: ReactNode
  edicao?: EdicaoDoHistorico
  /** Onde procurar as transações semelhantes nos detalhes; sem ele, só no período. */
  historico?: TransacaoCategorizada[]
}

const ordens: { valor: Ordem; rotulo: string }[] = [
  { valor: 'recentes', rotulo: 'Mais recentes' },
  { valor: 'antigas', rotulo: 'Mais antigas' },
  { valor: 'maior', rotulo: 'Maior valor' },
  { valor: 'menor', rotulo: 'Menor valor' },
]

const tipos: { valor: TipoDeFiltro; rotulo: string }[] = [
  { valor: '', rotulo: 'Todas as transações' },
  { valor: 'entradas', rotulo: 'Só entradas' },
  { valor: 'saidas', rotulo: 'Só saídas' },
  { valor: 'cartao', rotulo: 'Só no cartão' },
]

// No celular cada linha é nome e valor, com categoria e data embaixo, como no app do banco; as ações ficam nos detalhes.
// Os papéis de tabela são escritos porque o grid os apaga.
const linha = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2.5 md:table-row md:py-0'
const celula = 'md:border-b md:border-borda md:py-3 md:pr-4 md:group-last:border-0'

// Ao filtrar, a lista nova surge subindo de leve e os números trocam no lugar.
const suave = [0.22, 1, 0.36, 1] as const
const surgir = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3, ease: suave } }

export function ListaDeTransacoes({ transacoes, totais: totaisDoPeriodo, sufixo: sufixoDoPeriodo = 'do mês', periodo, edicao, filtroInicial, historico = transacoes }: Props) {
  const [aberta, setAberta] = useState<TransacaoCategorizada | null>(null)
  const [filtros, setFiltros] = useState<Filtros>({ busca: '', categoria: '', ordem: 'recentes', banco: '', tipo: '', comOcultas: false, ...filtroInicial })
  const mudar = (parte: Partial<Filtros>) => setFiltros({ ...filtros, ...parte })
  const bancos = bancosDe(transacoes)
  const ocultas = transacoes.filter((t) => t.oculta).length
  const temCartao = transacoes.some((t) => t.noCartao)
  const visiveis = filtrarTransacoes(transacoes, filtros)
  const filtrada = temFiltro(filtros)
  const { soMovimento, ...totais } = filtrada ? totaisFiltrados(visiveis, filtros.categoria) : { ...totaisDoPeriodo, soMovimento: false }
  // Na busca, só anima quando o resultado muda, para a lista não piscar a cada letra.
  const daBusca = filtros.busca.trim() && visiveis.length
  const chaveDaLista = [daBusca, filtros.categoria, filtros.grupo, filtros.banco, filtros.tipo, filtros.ordem, filtros.comOcultas].join('|')
  const sufixo = filtrada ? 'do filtro' : sufixoDoPeriodo
  // Por valor, os dias se misturam: aí a data volta para cada linha.
  const porDia = useTelaPequena() && (filtros.ordem === 'recentes' || filtros.ordem === 'antigas')
  const idDaBusca = useId()
  const [filtrando, setFiltrando] = useState(false)
  const ativos = [filtros.banco, filtros.tipo, filtros.categoria, filtros.grupo, filtros.ordem !== 'recentes'].filter(Boolean).length

  const controles = (
    <>
        {bancos.length > 1 && (
          <Filtro rotulo="Banco" valor={filtros.banco ?? ''} aoMudar={(banco) => mudar({ banco })}>
            <option value="">Todas as contas</option>
            {bancos.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </Filtro>
        )}
        <Filtro rotulo="Tipo" valor={filtros.tipo ?? ''} aoMudar={(tipo) => mudar({ tipo: tipo as TipoDeFiltro })}>
          {tipos
            .filter((t) => t.valor !== 'cartao' || temCartao)
            .map((t) => (
              <option key={t.valor} value={t.valor}>
                {t.rotulo}
              </option>
            ))}
        </Filtro>
        <Filtro rotulo="Ordenar por" valor={filtros.ordem} aoMudar={(ordem) => mudar({ ordem: ordem as Ordem })}>
          {ordens.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.rotulo}
            </option>
          ))}
        </Filtro>
        <Filtro rotulo="Categoria" valor={filtros.categoria} aoMudar={(categoria) => mudar({ categoria })}>
          <option value="">Todas as categorias</option>
          {categoriasDe(transacoes).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Filtro>
        {filtros.grupo && (
          <button
            type="button"
            onClick={() => mudar({ grupo: '' })}
            aria-label={`Tirar o filtro do grupo ${filtros.grupo}`}
            className="flex h-10 items-center gap-2 rounded-full border border-borda bg-superficie px-4 text-sm hover:border-primaria"
          >
            Grupo: {filtros.grupo}
            <X aria-hidden className="size-4 opacity-70" />
          </button>
        )}
        {ocultas > 0 && (
          <button
            type="button"
            role="switch"
            aria-checked={filtros.comOcultas}
            onClick={() => mudar({ comOcultas: !filtros.comOcultas })}
            className="col-span-2 flex h-10 items-center gap-2 rounded-full px-2 text-texto-suave transition-colors hover:text-texto"
          >
            <span aria-hidden className={`flex h-6 w-10 items-center rounded-full p-1 transition-colors ${filtros.comOcultas ? 'bg-primaria' : 'bg-borda'}`}>
              <span className={`size-4 rounded-full bg-superficie transition-transform ${filtros.comOcultas ? 'translate-x-4' : ''}`} />
            </span>
            Mostrar ocultas ({ocultas})
          </button>
        )}
    </>
  )

  return (
    <>
      {/* No computador os filtros ficam na linha; no celular, num painel que sobe de baixo. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:gap-3 lg:flex lg:flex-wrap lg:items-center">
        {periodo}
        <button
          type="button"
          onClick={() => setFiltrando(true)}
          className="flex h-10 items-center justify-center gap-2 rounded-full border border-borda bg-superficie px-4 text-sm lg:hidden"
        >
          <SlidersHorizontal aria-hidden className="size-4 opacity-70" />
          Filtros{ativos > 0 && ` (${ativos})`}
        </button>
        <div className="hidden lg:contents">{!filtrando && controles}</div>
      </div>
      {filtrando && (
        <Dialogo
          rotulo="Filtros"
          entrada="baixo"
          aoFechar={() => setFiltrando(false)}
          className="mx-0 mt-auto mb-0 max-h-[85dvh] w-full max-w-none rounded-t-2xl border-t pb-[env(safe-area-inset-bottom)]"
          cabecalho={<h2 className="text-xl font-semibold tracking-tight">Filtros</h2>}
        >
          <div className="grid grid-cols-1 gap-3 [&_select]:w-full">{controles}</div>
        </Dialogo>
      )}

      <div className="grid grid-cols-3 rounded-2xl border border-borda bg-superficie py-1 sm:grid-cols-2 sm:gap-3 sm:rounded-none sm:border-0 sm:bg-transparent sm:py-0 lg:grid-cols-4">
        <Indicador rotulo="Total" icone={Hash} soNoComputador>
          {visiveis.length}
        </Indicador>
        <Indicador rotulo={soMovimento ? 'Entradas' : 'Receitas'} sufixo={sufixo} icone={ArrowDownLeft} cor="text-entrada">
          {formatarMoedaComSinal(totais.entradas, 'entrada')}
        </Indicador>
        <Indicador rotulo={soMovimento ? 'Saídas' : 'Despesas'} sufixo={sufixo} icone={ArrowUpRight} cor="text-saida">
          {formatarMoedaComSinal(totais.saidas, 'saida')}
        </Indicador>
        {/* A cor segue o que venceu: sobrou é verde como as receitas, faltou é vermelho como as despesas. */}
        <Indicador rotulo="Resultado" sufixo={sufixo} icone={Equal} cor={totais.resultado > 0 ? 'text-entrada' : totais.resultado < 0 ? 'text-saida' : ''}>
          {formatarMoeda(totais.resultado)}
        </Indicador>
      </div>

      {/* No celular a lista fica direto no fundo, como no app do banco, e os nomes ganham a largura do card. */}
      <section aria-label="Lista de transações" className="flex flex-col gap-2 sm:gap-4 sm:rounded-2xl sm:border sm:border-borda sm:bg-superficie sm:p-6">
        <label htmlFor={idDaBusca} className="relative w-full sm:max-w-80">
          <span className="sr-only">Buscar transações</span>
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 opacity-60" />
          <input
            id={idDaBusca}
            type="search"
            placeholder="Buscar transações…"
            value={filtros.busca}
            onChange={(e) => mudar({ busca: e.target.value })}
            className="h-10 w-full rounded-full border border-borda bg-superficie pr-4 pl-10 sm:bg-fundo outline-none placeholder:text-texto-suave focus-visible:border-primaria focus-visible:ring-2 focus-visible:ring-primaria/30"
          />
        </label>

        {visiveis.length === 0 ? (
          <motion.p {...surgir} className="py-8 text-center text-texto-suave">
            Nenhuma transação encontrada.
          </motion.p>
        ) : (
          <table role="table" aria-label="Transações" className="block w-full text-left md:table md:border-separate md:border-spacing-0">
            <thead role="rowgroup" className="hidden text-sm tracking-wider text-texto-suave uppercase md:table-header-group">
              <tr role="row">
                <Coluna className="w-full">Descrição</Coluna>
                <Coluna>Categoria</Coluna>
                <Coluna className="hidden lg:table-cell">Conta</Coluna>
                <Coluna>Data</Coluna>
                <Coluna className="text-right">Valor</Coluna>
                {edicao && (
                  <Coluna>
                    <span className="sr-only">Ações</span>
                  </Coluna>
                )}
              </tr>
            </thead>
            <motion.tbody key={chaveDaLista} {...surgir} role="rowgroup" className="block md:table-row-group">
              {(porDia ? agruparPorDia(visiveis) : [{ data: 'todas', rotulo: '', transacoes: visiveis }]).map((grupo) => (
                <Fragment key={grupo.data}>
                  {porDia && (
                    <tr role="row" className="block pt-4 pb-1">
                      <th role="rowheader" className="text-sm font-medium text-texto-suave first-letter:uppercase">
                        {grupo.rotulo}
                      </th>
                    </tr>
                  )}
                  {grupo.transacoes.map((t, i) => (
                    <Linha key={t.chave ?? `${t.data}-${t.descricao}-${i}`} transacao={t} edicao={edicao} semData={porDia} aoAbrir={() => setAberta(t)} />
                  ))}
                </Fragment>
              ))}
            </motion.tbody>
          </table>
        )}
      </section>

      {aberta && <DetalheDaTransacao transacao={aberta} historico={historico} edicao={edicao} aoEscolher={setAberta} aoFechar={() => setAberta(null)} />}
    </>
  )
}

function Coluna({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <th scope="col" role="columnheader" className={`border-b border-borda py-3 pr-4 font-normal ${className}`}>
      {children}
    </th>
  )
}

type LinhaProps = { transacao: TransacaoCategorizada; edicao?: EdicaoDoHistorico; /** O dia já está no título do grupo. */ semData: boolean; aoAbrir: () => void }

function Linha({ transacao: t, edicao, semData, aoAbrir }: LinhaProps) {
  const entrada = t.valor > 0
  const banco = t.banco ?? 'Inter'
  // A linha toda abre os detalhes, menos os controles que já têm ação própria.
  const abrir = (e: MouseEvent) => {
    if (!(e.target as HTMLElement).closest('button, select, a')) aoAbrir()
  }
  return (
    <tr role="row" onClick={abrir} className={`group cursor-pointer transition-colors md:hover:bg-fundo/60 ${linha}`}>
      <td role="cell" className={`min-w-0 md:max-w-0 ${celula}`}>
        <span className="flex items-center gap-3">
          <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${tomDaCategoria(t.categoria, t.grupo)}`}>
            <IconeDaCategoria categoria={t.categoria} grupo={t.grupo} className="size-4 opacity-70" />
          </span>
          <span className="flex min-w-0 flex-col">
            <button
              type="button"
              onClick={aoAbrir}
              aria-label={`Detalhes de ${t.descricao}`}
              title={t.descricao}
              className="truncate text-left font-medium outline-none focus-visible:underline md:font-normal"
            >
              {t.descricao}
            </button>
            <span className="text-sm text-texto-suave md:hidden">
              {semData ? t.categoria : `${formatarDiaEMes(t.data)} · ${t.categoria}`}
            </span>
            {t.oculta && (
              <span className="flex items-center gap-1 text-sm text-texto-suave">
                <EyeOff aria-hidden className="size-3.5 opacity-70" />
                Fora da soma
              </span>
            )}
            {t.provisoria && (
              <span className="flex items-center gap-1 text-sm text-texto-suave" title="Veio do atalho do iPhone. Some quando o extrato ou a fatura trouxer a mesma compra.">
                <Clock aria-hidden className="size-3.5 opacity-70" />
                A confirmar
              </span>
            )}
          </span>
        </span>
      </td>
      <td role="cell" className={`hidden min-w-0 md:table-cell ${celula}`}>
        <Etiqueta categoria={t.categoria} grupo={t.grupo} />
      </td>
      <td role="cell" className={`hidden whitespace-nowrap text-texto-suave lg:table-cell ${celula}`}>
        <span className="flex items-center gap-2">
          <IconeDoBanco banco={banco} pequeno />
          {banco}
          {t.noCartao && (
            <span className="flex items-center gap-1 text-sm">
              <CreditCard aria-hidden className="size-3.5 opacity-70" />
              Cartão
            </span>
          )}
        </span>
      </td>
      <td role="cell" className={`hidden whitespace-nowrap text-texto-suave tabular-nums md:table-cell ${celula}`}>
        {formatarData(t.data)}
      </td>
      <td
        role="cell"
        className={`text-right font-semibold whitespace-nowrap tabular-nums ${celula} ${t.oculta ? 'text-texto-suave line-through' : entrada ? 'text-entrada' : ''}`}
      >
        {formatarMoedaComSinal(t.valor, entrada ? 'entrada' : 'saida')}
      </td>
      {edicao && (
        <td role="cell" className={`hidden ${celula} md:table-cell md:pr-0`}>
          <span className="flex">
            <button
              type="button"
              aria-label={`${t.oculta ? 'Mostrar' : 'Ocultar'} ${t.descricao}`}
              title={t.oculta ? 'Voltar a somar' : 'Tirar das somas'}
              onClick={() => edicao.aoOcultar(t, !t.oculta)}
              className="grid size-8 place-items-center rounded-full text-texto-suave transition-colors hover:bg-fundo hover:text-texto"
            >
              {t.oculta ? <Eye aria-hidden className="size-4" /> : <EyeOff aria-hidden className="size-4" />}
            </button>
            {edicao.aoApagar && (
              <button
                type="button"
                aria-label={`Apagar ${t.descricao}`}
                title="Apagar"
                onClick={() => edicao.aoApagar?.(t)}
                className="grid size-8 place-items-center rounded-full text-texto-suave transition-colors hover:bg-fundo hover:text-saida"
              >
                <Trash2 aria-hidden className="size-4" />
              </button>
            )}
          </span>
        </td>
      )}
    </tr>
  )
}

type FiltroProps = { rotulo: string; valor: string; aoMudar: (valor: string) => void; children: ReactNode }

function Filtro({ rotulo, valor, aoMudar, children }: FiltroProps) {
  return (
    <Seletor aria-label={rotulo} value={valor} onChange={(e) => aoMudar(e.target.value)}>
      {children}
    </Seletor>
  )
}

type IndicadorProps = { rotulo: string; sufixo?: string; soNoComputador?: boolean; icone: LucideIcon; cor?: string; children: ReactNode }

function Indicador({ rotulo, sufixo, soNoComputador = false, icone: Icone, cor = '', children }: IndicadorProps) {
  return (
    <div role="group" aria-label={[rotulo, sufixo].filter(Boolean).join(' ')} className={`items-center gap-3 px-2.5 py-2 sm:flex sm:rounded-2xl sm:border sm:border-borda sm:bg-superficie sm:p-4 ${soNoComputador ? 'hidden' : 'flex'}`}>
      <Icone aria-hidden className={`hidden size-5 shrink-0 sm:block opacity-70 ${cor}`} />
      <span className="flex flex-col">
        <span className="text-xs text-texto-suave sm:text-sm">
          {rotulo}
          {sufixo && <span className="hidden sm:inline"> {sufixo}</span>}
        </span>
        <span className={`text-sm font-semibold tracking-tight tabular-nums sm:text-lg sm:tracking-normal ${cor}`}>
          <motion.span key={String(children)} {...surgir} className="inline-block">
            {children}
          </motion.span>
        </span>
      </span>
    </div>
  )
}
