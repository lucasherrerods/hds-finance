import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Dinheiro, corDoLugar, formatarMes, formatarMoeda, formatarPercentual } from '../../shared'
import type { ResumoMensal } from '../import'
import { gruposDoMes, type GrupoDoMes } from './gruposDoMes'
import { IconeDaCategoria } from './IconeDaCategoria'
import { MosaicoDoMes } from './MosaicoDoMes'
import { Seta } from './Seta'

const SUAVE = [0.22, 1, 0.36, 1] as const

/** Os gastos de um mês, por grupo, com as categorias de cada grupo abaixo dele. */
/** O filtro que a aba Transações aplica ao abrir: uma categoria ou um grupo inteiro. */
export type FiltroDaCategoria = { categoria: string } | { grupo: string }

type Props = {
  meses: ResumoMensal[]
  /** Clique numa categoria ou no atalho do grupo; sem ele, as linhas não são clicáveis. */
  aoEscolher?: (filtro: FiltroDaCategoria, mes: { ano: number; mes: number }) => void
}

export function CategoriasDoMes({ meses, aoEscolher }: Props) {
  const [indice, setIndice] = useState(meses.length - 1)
  const mes = meses[Math.min(indice, meses.length - 1)]
  if (!mes) return null
  const grupos = gruposDoMes(mes.gastosPorCategoria)
  const total = grupos.reduce((s, g) => s + g.total, 0)
  const maior = grupos[0]?.total ?? 1
  const nome = formatarMes(mes.ano, mes.mes)
  const doAnterior = gruposDoMes(meses[indice - 1]?.gastosPorCategoria ?? []).reduce((s, g) => s + g.total, 0)
  const variacao = doAnterior > 0 ? ((total - doAnterior) / doAnterior) * 100 : 0

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <section aria-label="Total do mês" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 azul faixa faixa-final encosta sm:flex-nowrap sm:gap-6">
        <div className="flex flex-col sm:gap-1">
          <span className="text-3xl font-bold tracking-[-0.03em] tabular-nums sm:text-6xl"><Dinheiro>{formatarMoeda(total)}</Dinheiro></span>
          <span className="text-texto-suave">gasto em {nome}</span>
          {Math.round(variacao) !== 0 && (
            <span className={`text-sm ${variacao > 0 ? 'text-saida' : 'text-entrada'}`}>
              {formatarPercentual(variacao)} vs. {formatarMes(meses[indice - 1].ano, meses[indice - 1].mes).toLowerCase()}
            </span>
          )}
        </div>
        <div className="flex w-full items-center justify-between gap-1 sm:w-auto">
          <Seta rotulo="Mês anterior" icone={ChevronLeft} ativa={indice > 0} aoClicar={() => setIndice(indice - 1)} />
          <span className="min-w-40 text-center font-medium first-letter:uppercase">{nome}</span>
          <Seta rotulo="Mês seguinte" icone={ChevronRight} ativa={indice < meses.length - 1} aoClicar={() => setIndice(indice + 1)} />
        </div>
      </section>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${mes.ano}-${mes.mes}`}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25, ease: SUAVE }}
          className={grupos.length > 0 ? 'grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-8' : undefined}
        >
          <MosaicoDoMes grupos={grupos} />
          <section aria-label="Gastos por grupo" className="flex min-w-0 flex-col rounded-2xl bg-superficie">
          <h2 className="titulo-do-cartao border-b border-borda p-4 sm:p-6">Categorias</h2>
          {grupos.length === 0 ? (
            <p className="p-4 text-texto-suave sm:p-6">Nenhum gasto neste mês.</p>
          ) : (
            <ul>
              {grupos.map((g, i) => (
                <Grupo key={g.grupo} grupo={g} cor={corDoLugar(i)} maior={maior} aoEscolher={aoEscolher && ((filtro) => aoEscolher(filtro, mes))} />
              ))}
            </ul>
          )}
          </section>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/** A própria linha é a barra: um fundo na cor do grupo, do tamanho do gasto dele perto do maior. */
function Preenchimento({ fracao, cor }: { fracao: number; cor: string }) {
  return (
    <motion.span
      aria-hidden
      className="absolute inset-y-1.5 left-2 rounded-xl"
      style={{ backgroundColor: `color-mix(in oklab, ${cor} 20%, transparent)` }}
      initial={{ width: 0 }}
      animate={{ width: `calc(${Math.min(Math.max(fracao, 0.02), 1) * 100}% - 1rem)` }}
      transition={{ duration: 0.6, ease: SUAVE }}
    />
  )
}

type GrupoProps = { grupo: GrupoDoMes; cor: string; maior: number; aoEscolher?: (filtro: FiltroDaCategoria) => void }

function Grupo({ grupo: g, cor, maior, aoEscolher }: GrupoProps) {
  const [aberto, setAberto] = useState(true)
  return (
    <li className="border-b border-borda last:border-0">
      <div className="relative flex items-center">
        <Preenchimento fracao={g.total / maior} cor={cor} />
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
        className="relative flex min-w-0 flex-1 items-center gap-4 py-4 pl-4 text-left sm:pl-6"
      >
        <ChevronDown aria-hidden className={`hidden size-4 shrink-0 text-texto-suave transition-transform sm:block ${aberto ? '' : '-rotate-90'}`} />
        <span className="icone-da-lista" style={{ backgroundColor: `color-mix(in oklab, ${cor} 25%, var(--color-superficie))` }}>
          <IconeDaCategoria categoria={g.grupo} grupo={g.grupo} className="size-5 opacity-70 sm:size-4" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{g.grupo}</span>
          <span className="text-sm text-texto-suave">{g.categorias.length === 1 ? '1 categoria' : `${g.categorias.length} categorias`}</span>
        </span>
        <span className="font-semibold whitespace-nowrap tabular-nums">{formatarMoeda(g.total)}</span>
      </button>
      {aoEscolher && (
        <button
          type="button"
          onClick={() => aoEscolher({ grupo: g.grupo })}
          aria-label={`Ver transações de ${g.grupo}`}
          title="Ver transações"
          className="relative mr-1 grid size-9 shrink-0 place-items-center rounded-full text-texto-suave transition-colors hover:bg-fundo hover:text-texto sm:mr-4"
        >
          <ArrowRight aria-hidden className="size-4" />
        </button>
      )}
      </div>
      <AnimatePresence initial={false}>
        {aberto && (
          <motion.ul
            aria-label={`Categorias de ${g.grupo}`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: SUAVE }}
            className="overflow-hidden"
          >
            {g.categorias.map((c) => {
              const conteudo = (
                <>
                  <span className="min-w-0 flex-1 border-l border-borda pl-4 text-texto-suave">{c.categoria}</span>
                  <span className="whitespace-nowrap text-texto-suave tabular-nums">{formatarMoeda(c.valor)}</span>
                </>
              )
              const linha = 'flex w-full items-center gap-4 py-3 pr-6 pl-8 text-left sm:pr-6 sm:pl-16'
              return (
                <li key={c.categoria}>
                  {aoEscolher ? (
                    <button
                      type="button"
                      onClick={() => aoEscolher({ categoria: c.categoria })}
                      aria-label={`Ver transações de ${c.categoria}`}
                      className={`${linha} transition-colors hover:bg-fundo/50`}
                    >
                      {conteudo}
                    </button>
                  ) : (
                    <div className={linha}>{conteudo}</div>
                  )}
                </li>
              )
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </li>
  )
}
