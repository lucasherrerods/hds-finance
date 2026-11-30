type Props = { className?: string }

/** Um bloco cinza com brilho, no lugar de algo que ainda está chegando. */
export function Esqueleto({ className = '' }: Props) {
  return <span aria-hidden className={`esqueleto block rounded-xl ${className}`} />
}

/** O desenho do painel enquanto os dados chegam: saldo, números do mês, gráfico e lista. */
export function EsqueletoDoPainel({ rotulo }: { rotulo: string }) {
  return (
    <div role="status" aria-live="polite" className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:py-10">
      <span className="sr-only">{rotulo}</span>
      <div className="flex flex-col gap-2">
        <Esqueleto className="h-4 w-24" />
        <Esqueleto className="h-9 w-56" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="col-span-2 flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
          <Esqueleto className="size-10 rounded-full" />
          <Esqueleto className="h-4 w-28" />
          <Esqueleto className="h-9 w-40" />
        </div>
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
            <Esqueleto className="h-4 w-16" />
            <Esqueleto className="h-7 w-24" />
            <Esqueleto className="h-2 w-full rounded-full" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
        <Esqueleto className="h-5 w-40" />
        <Esqueleto className="h-48 w-full" />
      </div>
      <div className="flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <Esqueleto className="size-9 shrink-0" />
            <Esqueleto className="h-4 flex-1" />
            <Esqueleto className="h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  )
}
