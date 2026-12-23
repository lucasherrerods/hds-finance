import { TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Barra, formatarPercentual, Sparkline } from '../../shared'

type CabecalhoProps = { sobretitulo: string; titulo: string; descricao?: string; acoes?: ReactNode; /** No celular, o azul acaba aqui: nada abaixo continua o topo. */ sozinho?: boolean }

/** Topo de cada seção: o período em cima, o nome da seção e uma frase curta. */
export function CabecalhoDaSecao({ sobretitulo, titulo, descricao, acoes, sozinho = false }: CabecalhoProps) {
  return (
    <header className={`flex flex-wrap items-end justify-between gap-4 max-sm:azul max-sm:faixa max-sm:emenda-do-topo max-sm:-mt-5 max-sm:pt-4 ${sozinho ? 'max-sm:faixa-final' : 'max-sm:pb-4'}`}>
      <div className="flex flex-col sm:gap-2">
        <span className="text-xs font-medium tracking-wider text-texto-suave uppercase sm:text-sm">{sobretitulo}</span>
        <h1 className="text-2xl leading-tight font-bold tracking-[-0.03em] first-letter:uppercase sm:text-4xl">{titulo}</h1>
        {descricao && <p className="hidden max-w-[60ch] text-texto-suave sm:block">{descricao}</p>}
      </div>
      {acoes}
    </header>
  )
}

type NumeroProps = {
  rotulo: string
  icone: LucideIcon
  valor: string
  cor?: string
  /** Variação em %; `subirEBom` diz se subir é boa notícia, para a cor. */
  variacao?: number | null
  subirEBom?: boolean
  /** De 0 a 1: uma barra fina mostra o tamanho deste número perto dos vizinhos (entrou x saiu). */
  proporcao?: number
  /** Os valores do período, para uma linha pequena com a forma deles. Só no computador. */
  serie?: number[]
}

/** Os números num bloco azul: lado a lado no computador; no celular, linhas que continuam o topo da tela. */
export function GrupoDeNumeros({ children }: { children: ReactNode }) {
  return (
    <div className="azul max-sm:faixa max-sm:faixa-final max-sm:-mt-[1.125rem] sm:rounded-3xl sm:p-4">
      <div className="flex flex-col divide-y divide-borda rounded-2xl bg-superficie px-4 sm:grid sm:grid-cols-3 sm:gap-4 sm:divide-y-0 sm:rounded-none sm:bg-transparent sm:px-0">{children}</div>
    </div>
  )
}

/** Um número grande com rótulo e, quando houver, a comparação com o mês anterior. Sempre dentro de um `GrupoDeNumeros`. */
export function CartaoDeNumero({ rotulo, icone: Icone, valor, cor = 'text-texto', variacao = null, subirEBom = true, proporcao, serie }: NumeroProps) {
  const bom = variacao !== null && (variacao > 0) === subirEBom
  const Seta = (variacao ?? 0) > 0 ? TrendingUp : TrendingDown

  return (
    <div role="group" aria-label={rotulo} className="flex min-w-0 items-center gap-3 py-3 sm:flex-col sm:items-stretch sm:rounded-2xl sm:border sm:border-borda sm:bg-superficie sm:p-6">
      <span className="mr-auto flex items-center gap-2 text-sm text-texto-suave sm:mr-0">
        <Icone aria-hidden className="size-4 opacity-70" />
        {rotulo}
      </span>
      <span className={`order-2 shrink-0 text-lg font-semibold tracking-tight tabular-nums sm:order-none sm:shrink sm:text-2xl sm:break-words ${cor}`}>{valor}</span>
      {proporcao !== undefined && (
        <span className={`hidden sm:block ${cor}`}>
          <Barra fracao={proporcao} cor="bg-current" />
        </span>
      )}
      {serie && serie.length > 1 && (
        <span className={`hidden sm:block ${cor === 'text-texto' ? 'text-primaria' : cor}`}>
          <Sparkline valores={serie} />
        </span>
      )}
      {variacao !== null && Math.round(variacao) !== 0 && (
        <span className={`order-1 flex items-center gap-1 text-sm sm:order-none ${bom ? 'text-entrada' : 'text-saida'}`}>
          <Seta aria-hidden className="size-4" />
          {formatarPercentual(variacao)} <span className="sr-only text-texto-suave sm:not-sr-only">vs. mês anterior</span>
        </span>
      )}
    </div>
  )
}

/** Quando a seção não tem o que mostrar com este extrato. */
export function SemDados({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-borda bg-superficie p-4 sm:p-8 text-texto-suave">{children}</p>
}

/** A foto do Google; sem ela, a inicial do nome. */
export function Avatar({ pessoa, tamanho }: { pessoa: { nome: string; foto?: string | null }; tamanho: string }) {
  return pessoa.foto ? (
    <img src={pessoa.foto} alt="" referrerPolicy="no-referrer" className={`${tamanho} rounded-full object-cover ring-2 ring-borda`} />
  ) : (
    <span aria-hidden className={`${tamanho} grid place-items-center rounded-full bg-primaria-suave font-semibold text-primaria ring-2 ring-borda`}>
      {pessoa.nome.trim().charAt(0).toUpperCase()}
    </span>
  )
}
