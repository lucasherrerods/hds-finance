import { Telescope } from 'lucide-react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { formatarMes, formatarMoeda } from '../../shared'
import type { Projecao } from './api'

/** Como o mês em andamento deve fechar. Os números vêm prontos da api, que mistura o ritmo do mês com o costume dos anteriores. */
export function ProjecaoDoMes({ projecao: p }: { projecao: Projecao }) {
  const sobra = p.sobraProjetada >= 0
  const mes = formatarMes(p.ano, p.mes).split(' ')[0]

  return (
    <section aria-label="Projeção do mês" className="flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-6">
      <h3 className="flex items-center gap-2 text-sm font-medium tracking-wider text-texto-suave uppercase">
        <Telescope aria-hidden className="size-4 opacity-70" />
        Projeção do mês
      </h3>
      <p className="text-lg">
        Nesse ritmo, você fecha {mes} {sobra ? 'sobrando' : 'faltando'}{' '}
        <span className={`text-2xl font-bold tracking-tight whitespace-nowrap tabular-nums ${sobra ? 'text-entrada' : 'text-saida'}`}>
          {formatarMoeda(Math.abs(p.sobraProjetada))}
        </span>
      </p>
      <div className="flex flex-col gap-2">
        <span aria-hidden className="h-2 overflow-hidden rounded-full bg-fundo">
          <motion.span
            className="block h-full rounded-full bg-primaria"
            initial={{ width: 0 }}
            animate={{ width: `${(p.diasPassados / p.diasNoMes) * 100}%` }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
        </span>
        <span className="text-sm text-texto-suave">
          Dia {p.diasPassados} de {p.diasNoMes}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero rotulo="Entrada prevista" valor={p.entradasPrevistas} />
        <Numero rotulo="Gasto até agora" valor={p.gastoAteAgora} />
        <Numero rotulo="Gasto previsto no mês" valor={p.gastoProjetado}>
          {p.recorrentesPendentes > 0 && <>com {formatarMoeda(p.recorrentesPendentes)} de recorrentes que faltam</>}
        </Numero>
        <Numero rotulo="Investido no mês" valor={p.investidoNoMes}>
          Investir não conta como gasto
        </Numero>
      </dl>
    </section>
  )
}

function Numero({ rotulo, valor, children }: { rotulo: string; valor: number; children?: ReactNode }) {
  return (
    <div role="group" aria-label={rotulo} className="flex min-w-0 flex-col gap-1 rounded-xl bg-fundo p-4">
      <dt className="text-sm text-texto-suave">{rotulo}</dt>
      <dd className="font-semibold tabular-nums">{formatarMoeda(valor)}</dd>
      {children && <dd className="text-sm text-texto-suave">{children}</dd>}
    </div>
  )
}
