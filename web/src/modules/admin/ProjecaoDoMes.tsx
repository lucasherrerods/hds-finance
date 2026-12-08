import { Telescope } from 'lucide-react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { formatarMoeda } from '../../shared'
import type { Projecao } from './api'

/**
 * O destaque é o que ainda dá para gastar sem mexer no investimento; a projeção vem como aviso logo abaixo.
 * Os números vêm prontos da api, que mistura o ritmo do mês com o costume dos anteriores.
 */
export function ProjecaoDoMes({ projecao: p, rendimentoEstimado = null }: { projecao: Projecao; rendimentoEstimado?: number | null }) {
  const diasQueFaltam = p.diasNoMes - p.diasPassados
  const livrePositivo = p.livre >= 0
  const cabe = p.saldoProjetado >= 0

  return (
    <section aria-label="Projeção do mês" className="flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-6">
      <h3 className="flex items-center gap-2 text-sm font-medium tracking-wider text-texto-suave uppercase">
        <Telescope aria-hidden className="size-4 opacity-70" />
        Projeção do mês
      </h3>

      <div role="group" aria-label="Livre até o fim do mês" className="flex flex-col gap-1">
        <span className="text-texto-suave">Livre até o fim do mês</span>
        <span className={`text-3xl font-bold tracking-tight tabular-nums ${livrePositivo ? 'text-entrada' : 'text-saida'}`}>
          {formatarMoeda(p.livre)}
        </span>
        <span className="text-sm text-texto-suave">
          {livrePositivo && diasQueFaltam > 0
            ? `${formatarMoeda(p.livrePorDia)} por dia nos ${diasQueFaltam} dias que faltam, sem mexer no investido`
            : 'O que este mês deixa gastar já acabou, sem mexer no investido'}
        </span>
      </div>

      <p className={`rounded-xl p-4 ${cabe ? 'bg-fundo text-texto' : 'bg-calor-1 text-texto'}`}>
        {cabe ? (
          <>No seu ritmo de costume, sobram {formatarMoeda(p.saldoProjetado)} livres no fim do mês.</>
        ) : (
          <>
            No seu ritmo de costume, você gasta {formatarMoeda(p.gastoProjetado)} no mês e passa{' '}
            <span className="font-semibold text-saida">{formatarMoeda(-p.saldoProjetado)}</span> do livre.
          </>
        )}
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
        <Numero rotulo="Investido no mês" valor={p.investidoNoMes}>
          {rendimentoEstimado !== null ? <>Fica fora do livre. O aplicado rende cerca de {formatarMoeda(rendimentoEstimado)} no mês a 100% do CDI</> : 'Fica fora do livre'}
        </Numero>
        <Numero rotulo="Gasto até agora" valor={p.gastoAteAgora}>
          {p.recorrentesPendentes > 0 && <>Faltam {formatarMoeda(p.recorrentesPendentes)} de recorrentes</>}
        </Numero>
        <Numero rotulo="Resultado previsto" valor={p.sobraProjetada}>
          Renda menos gastos, sem o investido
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
