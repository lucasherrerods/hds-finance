import { Logo } from './Logo'

type Props = {
  /** `abertura` toca uma vez e termina com o cartão no centro; `espera` repete, com o cartão voltando para trás da logo. */
  modo: 'abertura' | 'espera'
  /** A cor do fundo onde a logo está: o disco atrás dela precisa esconder o cartão. */
  fundo: string
}

/** Um cartão sai de trás da logo e gira: a frente é o cartão, o verso é o resumo do mês. Decorativo. */
export function LogoComCartao({ modo, fundo }: Props) {
  return (
    <span aria-hidden data-modo={modo} className="logo-com-cartao relative grid h-56 w-64 place-items-center perspective-[60rem]">
      <span className="luz absolute size-56 rounded-full bg-cartao/40 blur-3xl" />
      <span className="cartao absolute h-28 w-44 transform-3d">
        <span className="absolute inset-0 flex flex-col justify-between rounded-2xl bg-cartao p-4 text-sobre-topo backface-hidden">
          <span className="flex items-center justify-between">
            <Logo className="size-6" />
            <span className="h-5 w-7 rounded-md bg-current opacity-30" />
          </span>
          <span className="flex justify-between">
            <span className="h-2 w-20 rounded-full bg-current opacity-40" />
            <span className="h-2 w-8 rounded-full bg-current opacity-70" />
          </span>
        </span>
        <span className="absolute inset-0 flex rotate-y-180 flex-col justify-between rounded-2xl border-2 border-cartao bg-topo p-4 backface-hidden">
          <span className="h-2 w-16 rounded-full bg-sobre-topo/40" />
          <span className="h-5 w-28 rounded-full bg-sobre-topo" />
          <span className="flex gap-1">
            <span className="h-2 flex-3 rounded-full bg-cartao" />
            <span className="h-2 flex-2 rounded-full bg-grafico-2" />
            <span className="h-2 flex-1 rounded-full bg-entrada" />
          </span>
        </span>
      </span>
      <span className={`marca relative grid size-20 place-items-center rounded-full ${fundo}`}>
        <Logo className="size-20" />
      </span>
    </span>
  )
}
