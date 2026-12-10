import { Telescope } from 'lucide-react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { formatarMoeda } from '../../shared'
import type { Projecao } from './api'

/**
 * O destaque é o que ainda dá para gastar sem mexer no investimento; a projeção vem como aviso logo abaixo.
 * Os números vêm prontos da api, que mistura o ritmo do mês com o costume dos anteriores.
 */
export function ProjecaoDoMes({ projecao: p }: { projecao: Projecao }) {
  const diasQueFaltam = p.diasNoMes - p.diasPassados
  const livrePositivo = p.livre >= 0
  const cabe = p.saldoProjetado >= 0

  return (
    <section aria-label="Projeção do mês" className="flex flex-col gap-3 rounded-2xl border border-borda bg-superficie p-4 sm:gap-4 sm:p-6">
      <h3 className="flex items-center gap-2 text-sm font-medium tracking-wider text-texto-suave uppercase">
        <Telescope aria-hidden className="size-4 opacity-70" />
        Projeção do mês
      </h3>

      <div role="group" aria-label="Livre até o fim do mês" className="flex flex-col gap-1">
        <span className="text-texto-suave">Livre até o fim do mês</span>
        <span className={`text-2xl sm:text-3xl font-bold tracking-tight tabular-nums ${livrePositivo ? 'text-entrada' : 'text-saida'}`}>
          {formatarMoeda(p.livre)}
        </span>
        <span className="text-sm text-texto-suave">
          {livrePositivo && diasQueFaltam > 0
            ? `${formatarMoeda(p.livrePorDia)} por dia nos ${diasQueFaltam} dias que faltam, sem mexer no investido`
            : 'O que este mês deixa gastar já acabou, sem mexer no investido'}
        </span>
      </div>

      <p className={`text-sm text-texto sm:rounded-xl sm:p-4 sm:text-base ${cabe ? 'sm:bg-fundo' : 'sm:bg-calor-1'}`}>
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

      {/* No celular fica só o previsto: o gasto até agora é o "Saiu" do alto da tela. */}
      <dl className="grid gap-3 sm:grid-cols-2">
        <Numero rotulo="Gasto até agora" valor={p.gastoAteAgora} soNoComputador>
          {p.recorrentesPendentes > 0 && <>Faltam {formatarMoeda(p.recorrentesPendentes)} de recorrentes</>}
        </Numero>
        <Numero rotulo="Resultado previsto" valor={p.sobraProjetada}>
          Renda menos gastos, sem o investido
        </Numero>
      </dl>
    </section>
  )
}

function Numero({ rotulo, valor, soNoComputador = false, children }: { rotulo: string; valor: number; soNoComputador?: boolean; children?: ReactNode }) {
  return (
    <div role="group" aria-label={rotulo} className={`min-w-0 justify-between gap-1 sm:flex sm:flex-col sm:justify-start sm:rounded-xl sm:bg-fundo sm:p-4 ${soNoComputador ? 'hidden' : 'flex'}`}>
      <dt className="text-sm text-texto-suave">{rotulo}</dt>
      <dd className="font-semibold tabular-nums">{formatarMoeda(valor)}</dd>
      {children && <dd className="hidden text-sm sm:block text-texto-suave">{children}</dd>}
    </div>
  )
}
