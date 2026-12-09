import { TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatarPercentual } from '../../shared'

type CabecalhoProps = { sobretitulo: string; titulo: string; descricao?: string; acoes?: ReactNode }

/** Topo de cada seção: o período em cima, o nome da seção e uma frase curta. */
export function CabecalhoDaSecao({ sobretitulo, titulo, descricao, acoes }: CabecalhoProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium tracking-wider text-texto-suave uppercase">{sobretitulo}</span>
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
}

/** Um número grande com rótulo e, quando houver, a comparação com o mês anterior. */
export function CartaoDeNumero({ rotulo, icone: Icone, valor, cor = 'text-texto', variacao = null, subirEBom = true, proporcao }: NumeroProps) {
  const bom = variacao !== null && (variacao > 0) === subirEBom
  const Seta = (variacao ?? 0) > 0 ? TrendingUp : TrendingDown

  return (
    <div role="group" aria-label={rotulo} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
      <span className="flex items-center gap-2 text-sm text-texto-suave">
        <Icone aria-hidden className="size-4 opacity-70" />
        {rotulo}
      </span>
      <span className={`text-xl font-semibold tracking-tight break-words tabular-nums sm:text-2xl ${cor}`}>{valor}</span>
      {proporcao !== undefined && (
        <span aria-hidden className="h-2 overflow-hidden rounded-full bg-fundo">
          <span className={`block h-full rounded-full bg-current ${cor}`} style={{ width: `${Math.max(proporcao * 100, 2)}%` }} />
        </span>
      )}
      {variacao !== null && Math.round(variacao) !== 0 && (
        <span className={`flex items-center gap-1 text-sm ${bom ? 'text-entrada' : 'text-saida'}`}>
          <Seta aria-hidden className="size-4" />
          {formatarPercentual(variacao)} <span className="text-texto-suave">vs. mês anterior</span>
        </span>
      )}
    </div>
  )
}

/** Quando a seção não tem o que mostrar com este extrato. */
export function SemDados({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-borda bg-superficie p-8 text-texto-suave">{children}</p>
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
