/** A linha de gastos do topo da Visão geral se desenhando sem parar: é o sinal de espera do sistema. Decorativa. */
export function LinhaDesenhando({ className = '' }: { className?: string }) {
  const quadro = { viewBox: '0 0 100 100', preserveAspectRatio: 'none', fill: 'none', strokeLinejoin: 'round', strokeLinecap: 'round' } as const
  return (
    <span aria-hidden className={`relative block ${className}`}>
      <svg {...quadro} className="absolute inset-0 size-full overflow-visible">
        <polyline points="0,100 6,62 14,50 32,46 50,42 62,36 70,24 84,14 100,8" className="stroke-texto-suave opacity-60" strokeWidth={1.5} strokeDasharray="2 5" vectorEffect="non-scaling-stroke" />
      </svg>
      <svg {...quadro} className="linha-desenhando absolute inset-0 size-full overflow-visible">
        <polyline points="0,100 7,72 15,60 32,57 48,52 56,40 68,34 82,24 100,18" stroke="currentColor" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
      </svg>
    </span>
  )
}
