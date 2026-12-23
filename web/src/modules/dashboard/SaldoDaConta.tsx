import { formatarMoeda, IconeDoBanco, nomeDoBanco, type NomeDoBanco } from '../../shared'

export type Saldo = { valor: number; em: string; informado: boolean; antesDoHistorico: number | null; banco?: NomeDoBanco }

const bancoDo = (s: Saldo): NomeDoBanco => s.banco ?? 'Inter'

/**
 * O saldo de cada conta importada. Com uma só, o banco e o valor; com várias, a soma e cada conta embaixo.
 * Quando o banco não informou o saldo, é a soma do que foi importado, e o texto avisa.
 */
export function SaldoDaConta({ saldos }: { saldos: Saldo[] }) {
  if (saldos.length === 1) {
    const [saldo] = saldos
    return (
      <section aria-label="Saldo da conta" className="flex items-center gap-3 sm:gap-4 sm:rounded-2xl sm:border sm:border-borda sm:bg-superficie sm:p-6">
        <IconeDoBanco banco={bancoDo(saldo)} />
        <div className="flex min-w-0 flex-col sm:gap-1">
          <h2 className="text-sm text-texto-suave">
            {saldo.informado ? 'Saldo da conta' : 'Saldo estimado'} · {nomeDoBanco(bancoDo(saldo))}
          </h2>
          <span className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">{formatarMoeda(saldo.valor)}</span>
        </div>
      </section>
    )
  }

  const total = saldos.reduce((soma, s) => soma + s.valor, 0)
  return (
    <section aria-label="Saldo das contas" className="flex flex-col gap-4 sm:rounded-2xl sm:border sm:border-borda sm:bg-superficie sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-sm text-texto-suave">Saldo nas contas</h2>
        <span className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">{formatarMoeda(total)}</span>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {saldos.map((s) => (
          <li key={bancoDo(s)} className="flex items-center gap-3 rounded-xl bg-fundo p-3">
            <IconeDoBanco banco={bancoDo(s)} pequeno />
            <span className="min-w-0 flex-1 text-sm text-texto-suave">
              {nomeDoBanco(bancoDo(s))}
              {!s.informado && ' (estimado)'}
            </span>
            <span className="font-semibold tabular-nums">{formatarMoeda(s.valor)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
