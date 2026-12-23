import { Esqueleto, LinhaDesenhando, Marca } from '../../shared'

const vezes = (n: number) => Array.from({ length: n }, (_, i) => i)

/**
 * O painel antes dos dados: o topo azul já no lugar, com a linha se desenhando, e a folha com os cartões vazios.
 * As medidas acompanham as do layout e do `TopoDaVisaoGeral`, para nada pular quando os números chegam.
 */
export function PainelCarregando({ rotulo }: { rotulo: string }) {
  return (
    <div className="min-h-dvh">
      <span role="status" className="sr-only">
        {rotulo}
      </span>
      <div aria-hidden>
        <div className="cabecalho-no-topo">
          <div className="mx-auto flex h-14 w-full max-w-[86rem] items-center justify-between px-4 sm:h-16 sm:px-6">
            <span className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <Marca className="size-11" />
              hds finance
            </span>
            <span className="azul flex gap-3">
              <Esqueleto className="hidden h-10 w-36 rounded-full sm:block" />
              <Esqueleto className="size-10 rounded-full" />
              <Esqueleto className="size-10 rounded-full" />
            </span>
          </div>
          <div className="azul mx-auto hidden h-11 w-full max-w-[86rem] items-center gap-8 px-9 sm:flex">
            {vezes(7).map((i) => (
              <Esqueleto key={i} className="h-3 w-20" />
            ))}
          </div>
        </div>

        <div className="overflow-hidden px-4 pt-5 pb-barra sm:px-6 sm:pt-8 sm:pb-8 lg:py-10">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 sm:gap-8">
            <div className="azul faixa faixa-final emenda-do-topo encosta-no-cabecalho flex flex-col gap-6 pt-4 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-16 lg:gap-y-8 lg:pt-10">
              <div className="flex flex-col items-center gap-3 lg:items-start">
                <Esqueleto className="h-4 w-48" />
                <Esqueleto className="h-12 w-64" />
                <Esqueleto className="h-4 w-36" />
              </div>
              <div className="flex flex-col gap-6 lg:col-start-2 lg:row-span-3 lg:row-start-1">
                <LinhaDesenhando className="h-28 max-sm:-ml-4 sm:h-40 lg:h-auto lg:min-h-48 lg:flex-1" />
                <Esqueleto className="h-14 rounded-2xl" />
              </div>
              <div className="flex justify-between gap-3 sm:justify-start sm:gap-10">
                {vezes(3).map((i) => (
                  <Esqueleto key={i} className="h-12 w-24 sm:w-28" />
                ))}
              </div>
              <div className="grid grid-cols-4">
                {vezes(4).map((i) => (
                  <span key={i} className="flex flex-col items-center gap-2">
                    <Esqueleto className="size-12 rounded-full" />
                    <Esqueleto className="h-3 w-14" />
                  </span>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
              <CartaoVazio className="h-24 sm:h-44" />
              <CartaoVazio className="h-24 sm:h-44" />
            </div>
            <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
              <CartaoVazio className="h-80 lg:col-span-7" />
              <CartaoVazio className="hidden h-80 sm:flex lg:col-span-5" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function CartaoVazio({ className }: { className: string }) {
  return (
    <div className={`flex flex-col gap-4 overflow-hidden rounded-2xl border border-borda bg-superficie p-4 sm:p-6 ${className}`}>
      <Esqueleto className="h-4 w-32 shrink-0" />
      <Esqueleto className="h-8 w-48 shrink-0" />
      <Esqueleto className="min-h-0 flex-1" />
    </div>
  )
}
