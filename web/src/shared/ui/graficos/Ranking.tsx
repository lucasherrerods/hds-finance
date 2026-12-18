import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { Barra } from './Barra'

export type ItemDoRanking = { rotulo: string; valor: number; detalhe?: string }

type Props = {
  itens: ItemDoRanking[]
  rotulo: string
  formatar: (valor: number) => string
  /** Diz se subir é boa notícia: decide a cor. A seta e o sinal escrito aparecem sempre. */
  subirEBom?: boolean
}

/** Itens com valor positivo ou negativo, cada um com uma barra do tamanho dele perto do maior. */
export function Ranking({ itens, rotulo, formatar, subirEBom = true }: Props) {
  const maior = Math.max(...itens.map((i) => Math.abs(i.valor)), 0)
  if (!maior) return null

  return (
    <ol aria-label={rotulo} className="flex flex-col gap-4">
      {itens.map((item, i) => {
        const subiu = item.valor > 0
        const cor = subiu === subirEBom ? 'text-entrada' : 'text-saida'
        const Seta = subiu ? ArrowUpRight : ArrowDownRight
        return (
          <li key={item.rotulo} className="flex flex-col gap-2">
            <div className="flex items-start gap-2">
              <span className="min-w-0 flex-1 break-words">
                {item.rotulo}
                {item.detalhe && <span className="block text-sm text-texto-suave">{item.detalhe}</span>}
              </span>
              <span className={`flex shrink-0 items-center gap-1 font-semibold tabular-nums ${cor}`}>
                <Seta aria-hidden className="size-4" />
                {subiu ? '+' : '−'}
                {formatar(Math.abs(item.valor))}
              </span>
            </div>
            <span className={cor}>
              <Barra fracao={Math.abs(item.valor) / maior} cor="bg-current" atraso={i * 0.05} />
            </span>
          </li>
        )
      })}
    </ol>
  )
}
