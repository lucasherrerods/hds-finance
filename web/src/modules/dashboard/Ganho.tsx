import { formatarMoeda, formatarMoedaComSinal } from '../../shared'

type Props = { ganho: number; percentual: number; className?: string }

/** Quanto rendeu, em reais e em %. O sinal diz se ganhou ou perdeu; a cor só reforça. */
export function Ganho({ ganho, percentual, className = '' }: Props) {
  const perdeu = ganho < 0
  return (
    <span className={`whitespace-nowrap tabular-nums ${ganho === 0 ? 'text-texto-suave' : perdeu ? 'text-saida' : 'text-entrada'} ${className}`}>
      {ganho === 0
        ? formatarMoeda(0)
        : `${formatarMoedaComSinal(ganho, perdeu ? 'saida' : 'entrada')} (${perdeu ? '−' : '+'}${Math.abs(percentual).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)`}
    </span>
  )
}
