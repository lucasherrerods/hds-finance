import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { Dinheiro, formatarMoeda, IconeDoBanco, Interruptor, nomeDoBanco, type NomeDoBanco } from '../../shared'
import { lerContasEscondidas, salvarContasEscondidas } from './contasEscondidas'

export type Saldo = { valor: number; em: string; informado: boolean; antesDoHistorico: number | null; banco?: NomeDoBanco }

const bancoDo = (s: Saldo): NomeDoBanco => s.banco ?? 'Inter'

/**
 * O saldo de cada conta importada. Com uma só, o banco e o valor; com várias, a soma e cada conta embaixo.
 * Quando o banco não informou o saldo, é a soma do que foi importado, e o texto avisa.
 */
export function SaldoDaConta({ saldos: todos }: { saldos: Saldo[] }) {
  const [escondidas, setEscondidas] = useState(lerContasEscondidas)
  const [escolhendo, setEscolhendo] = useState(false)
  const [comContas, setComContas] = useState(false)
  const visiveis = todos.filter((s) => !escondidas.includes(bancoDo(s)))
  // Se o que estava escondido é tudo o que existe agora, mostra tudo de novo.
  const saldos = visiveis.length > 0 ? visiveis : todos

  const mostrar = (banco: NomeDoBanco, ligado: boolean) => {
    const novas = ligado ? escondidas.filter((b) => b !== banco) : [...escondidas, banco]
    setEscondidas(novas)
    salvarContasEscondidas(novas)
  }

  const escolha = todos.length > 1 && (
    <>
      <button
        type="button"
        aria-label="Escolher contas"
        aria-expanded={escolhendo}
        onClick={() => setEscolhendo(!escolhendo)}
        className="grid size-10 shrink-0 place-items-center rounded-full text-texto-suave transition-colors hover:bg-fundo hover:text-texto"
      >
        <SlidersHorizontal aria-hidden className="size-4" />
      </button>
      {escolhendo && (
        <div className="flex basis-full flex-wrap gap-x-4 gap-y-1 border-t border-borda pt-3">
          {todos.map((s) => {
            const banco = bancoDo(s)
            const ligado = saldos.includes(s)
            return (
              <span key={banco} className="flex items-center">
                <Interruptor
                  ligado={ligado}
                  aoMudar={(l) => mostrar(banco, l)}
                  rotulo={`Mostrar ${nomeDoBanco(banco)}`}
                  desativado={ligado && saldos.length === 1}
                />
                <span className="text-sm text-texto-suave">{nomeDoBanco(banco)}</span>
              </span>
            )
          })}
        </div>
      )}
    </>
  )

  if (saldos.length === 1) {
    const [saldo] = saldos
    return (
      <section aria-label="Saldo da conta" className="flex flex-wrap items-center gap-3 rounded-2xl bg-superficie p-4 sm:gap-4 sm:p-6">
        <IconeDoBanco banco={bancoDo(saldo)} />
        <div className="flex min-w-0 flex-1 flex-col sm:gap-1">
          <h2 className="text-sm text-texto-suave">
            {saldo.informado ? 'Saldo da conta' : 'Saldo estimado'} · {nomeDoBanco(bancoDo(saldo))}
          </h2>
          <span className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl"><Dinheiro>{formatarMoeda(saldo.valor)}</Dinheiro></span>
        </div>
        {escolha}
      </section>
    )
  }

  const total = saldos.reduce((soma, s) => soma + s.valor, 0)
  return (
    <section aria-label="Saldo das contas" className="flex flex-col gap-4 rounded-2xl bg-superficie p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-1 flex-col gap-1">
          <h2 className="text-sm text-texto-suave">Saldo nas contas</h2>
          <span className="text-3xl font-bold tracking-tight tabular-nums sm:text-4xl"><Dinheiro>{formatarMoeda(total)}</Dinheiro></span>
        </div>
        {/* No celular, as contas ficam empilhadas e abrem com um toque. */}
        <button
          type="button"
          aria-label={`Ver as ${saldos.length} contas`}
          aria-expanded={comContas}
          onClick={() => setComContas(!comContas)}
          className="flex min-h-10 items-center rounded-full bg-fundo px-3 sm:hidden"
        >
          {saldos.map((s) => (
            <span key={bancoDo(s)} className="-ml-1.5 rounded-md ring-2 ring-fundo first:ml-0">
              <IconeDoBanco banco={bancoDo(s)} pequeno />
            </span>
          ))}
        </button>
        {escolha}
      </div>
      <ul className={`${comContas ? 'grid' : 'hidden'} gap-3 sm:grid sm:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))]`}>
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
