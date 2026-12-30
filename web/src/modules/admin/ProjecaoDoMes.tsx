import { Telescope } from 'lucide-react'
import { formatarMes, formatarMoeda } from '../../shared'
import type { Projecao } from './api'

/** O fim do mês como uma conta de cima para baixo: o que entra, menos cada coisa que sai. Os números vêm prontos da api. */
export function ProjecaoDoMes({ projecao: p }: { projecao: Projecao }) {
  const sobra = p.saldoProjetado >= 0
  const diasQueFaltam = p.diasNoMes - p.diasPassados
  const investiu = p.investidoNoMes >= 0

  const linhas = [
    { rotulo: 'Renda do mês', nota: 'o que já entrou ou o que costuma entrar', valor: p.entradasPrevistas, entra: true },
    { rotulo: investiu ? 'Investido' : 'Resgatado dos investimentos', valor: Math.abs(p.investidoNoMes), entra: !investiu },
    { rotulo: 'Já gasto', nota: `até o dia ${p.diasPassados}`, valor: p.gastoAteAgora, entra: false },
    { rotulo: 'Contas que ainda vão chegar', nota: 'seus recorrentes', valor: p.recorrentesPendentes, entra: false },
    { rotulo: 'Resto do mês', nota: 'o que você costuma gastar nesses dias', valor: p.gastoDosProximosDias, entra: false },
  ].filter((l) => l.valor > 0)

  return (
    <section aria-label="Como o mês deve terminar" className="flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
      <div className="flex flex-col gap-1">
        <h3 className="flex items-center gap-2 titulo-do-cartao">
          <Telescope aria-hidden className="size-4 opacity-70" />
          Como {formatarMes(p.ano, p.mes).toLowerCase()} deve terminar
        </h3>
        <p className="text-lg font-medium">
          Se você gastar como de costume, {sobra ? 'sobram' : 'faltam'}{' '}
          <span className={`font-bold tabular-nums ${sobra ? 'text-entrada' : 'text-saida'}`}>{formatarMoeda(Math.abs(p.saldoProjetado))}</span>.
        </p>
        {!sobra && p.livre > 0 && diasQueFaltam > 0 && (
          <p className="text-texto-suave">
            Para não faltar, gaste até {formatarMoeda(p.livrePorDia)} por dia {diasQueFaltam === 1 ? 'no dia que falta' : `nos ${diasQueFaltam} dias que faltam`}.
          </p>
        )}
      </div>
      <dl className="flex flex-col divide-y divide-borda">
        {linhas.map((l) => (
          <div key={l.rotulo} role="group" aria-label={l.rotulo} className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="flex min-w-0 flex-col sm:flex-row sm:items-baseline sm:gap-2">
              {l.rotulo}
              {l.nota && <span className="text-sm text-texto-suave">{l.nota}</span>}
            </dt>
            <dd className="shrink-0 tabular-nums">
              {l.entra ? '+' : '−'} {formatarMoeda(l.valor)}
            </dd>
          </div>
        ))}
        <div role="group" aria-label={sobra ? 'Deve sobrar' : 'Deve faltar'} className="flex items-baseline justify-between gap-4 pt-3 font-semibold">
          <dt>{sobra ? 'Deve sobrar' : 'Deve faltar'}</dt>
          <dd className={`shrink-0 tabular-nums ${sobra ? 'text-entrada' : 'text-saida'}`}>{formatarMoeda(Math.abs(p.saldoProjetado))}</dd>
        </div>
      </dl>
    </section>
  )
}
