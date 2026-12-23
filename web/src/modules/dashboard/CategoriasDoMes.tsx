import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Barra, corDaSerie, formatarMes, formatarMoeda, Rosca } from '../../shared'
import type { ResumoMensal } from '../import'
import { gruposDoMes, type GrupoDoMes } from './gruposDoMes'
import { IconeDaCategoria } from './IconeDaCategoria'
import { tomDaCategoria } from './iconesDeCategoria'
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

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <section aria-label="Total do mês" className="azul flex flex-wrap items-center justify-between gap-x-4 gap-y-3 max-sm:faixa max-sm:faixa-final max-sm:-mt-[1.125rem] sm:flex-nowrap sm:gap-6 sm:rounded-3xl sm:p-6">
        <div className="flex flex-col sm:gap-1">
          <span className="text-3xl font-bold tracking-[-0.03em] tabular-nums sm:text-4xl">{formatarMoeda(total)}</span>
          <span className="text-texto-suave">gasto em {nome}</span>
        </div>
        {/* As cores das fatias são as dos temas: sobre o azul, precisam do fundo da página atrás. */}
        <span className="rounded-full bg-pagina p-1.5">
          <Rosca fatias={grupos.map((g) => ({ rotulo: g.grupo, valor: g.total }))} />
        </span>
        <div className="flex w-full items-center justify-between gap-1 sm:w-auto">
          <Seta rotulo="Mês anterior" icone={ChevronLeft} ativa={indice > 0} aoClicar={() => setIndice(indice - 1)} />
          <span className="min-w-40 text-center font-medium first-letter:uppercase">{nome}</span>
          <Seta rotulo="Mês seguinte" icone={ChevronRight} ativa={indice < meses.length - 1} aoClicar={() => setIndice(indice + 1)} />
        </div>
      </section>

      <AnimatePresence mode="wait">
        <motion.section
          key={`${mes.ano}-${mes.mes}`}
          aria-label="Gastos por grupo"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25, ease: SUAVE }}
          className="flex flex-col rounded-2xl border border-borda bg-superficie"
        >
          <h2 className="titulo-do-cartao border-b border-borda p-4 sm:p-6">Categorias</h2>
          {grupos.length === 0 ? (
            <p className="p-4 text-texto-suave sm:p-6">Nenhum gasto neste mês.</p>
          ) : (
            <ul>
              {grupos.map((g, i) => (
                <Grupo key={g.grupo} grupo={g} cor={corDaSerie(i)} maior={maior} aoEscolher={aoEscolher && ((filtro) => aoEscolher(filtro, mes))} />
              ))}
            </ul>
          )}
        </motion.section>
      </AnimatePresence>
    </div>
  )
}

/** Só no computador: no celular o valor escrito basta. */
function BarraAoLado({ fracao, cor }: { fracao: number; cor: string }) {
  return (
    <span className="hidden w-24 shrink-0 sm:block md:w-32">
      <Barra fracao={fracao} corDaSerie={cor} />
    </span>
  )
}

type GrupoProps = { grupo: GrupoDoMes; cor: string; maior: number; aoEscolher?: (filtro: FiltroDaCategoria) => void }

function Grupo({ grupo: g, cor, maior, aoEscolher }: GrupoProps) {
  const [aberto, setAberto] = useState(true)
  return (
    <li className="border-b border-borda last:border-0">
      <div className="flex items-center">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
        className="flex min-w-0 flex-1 items-center gap-4 py-4 pl-4 text-left transition-colors hover:bg-fundo/50 sm:gap-4 sm:px-6"
      >
        <ChevronDown aria-hidden className={`hidden size-4 shrink-0 text-texto-suave transition-transform sm:block ${aberto ? '' : '-rotate-90'}`} />
        <span className={`icone-da-lista ${tomDaCategoria(g.grupo, g.grupo)}`}>
          <IconeDaCategoria categoria={g.grupo} grupo={g.grupo} className="size-5 opacity-70 sm:size-4" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{g.grupo}</span>
          <span className="text-sm text-texto-suave">{g.categorias.length === 1 ? '1 categoria' : `${g.categorias.length} categorias`}</span>
        </span>
        <span className="font-semibold whitespace-nowrap tabular-nums">{formatarMoeda(g.total)}</span>
        <BarraAoLado fracao={g.total / maior} cor={cor} />
      </button>
      {aoEscolher && (
        <button
          type="button"
          onClick={() => aoEscolher({ grupo: g.grupo })}
          aria-label={`Ver transações de ${g.grupo}`}
          title="Ver transações"
          className="mr-1 grid size-9 shrink-0 place-items-center rounded-full text-texto-suave transition-colors hover:bg-fundo hover:text-texto sm:mr-4"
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
                  <BarraAoLado fracao={c.valor / maior} cor={cor} />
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
