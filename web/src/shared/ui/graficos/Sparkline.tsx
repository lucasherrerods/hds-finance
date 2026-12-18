/** Linha pequena com a forma da série, sem eixos. Usa a cor do texto em volta (`currentColor`). Decorativa: o número vem escrito ao lado. */
export function Sparkline({ valores, altura = 32 }: { valores: number[]; altura?: number }) {
  if (valores.length < 2) return null
  const [min, max] = [Math.min(...valores), Math.max(...valores)]
  const faixa = max - min || 1
  const largura = 100
  const pontos = valores.map((v, i) => [(i / (valores.length - 1)) * largura, altura - 2 - ((v - min) / faixa) * (altura - 4)])
  const linha = pontos.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
  const [ultimoX, ultimoY] = pontos.at(-1)!

  return (
    <svg aria-hidden viewBox={`0 0 ${largura} ${altura}`} preserveAspectRatio="none" className="h-8 w-full overflow-visible" data-testid="sparkline">
      <polygon points={`0,${altura} ${linha} ${largura},${altura}`} fill="currentColor" opacity={0.08} />
      <polyline points={linha} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={ultimoX} cy={ultimoY} r={2.5} fill="currentColor" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
