import { CalendarHeart, Crown, Leaf, MapPin, Receipt, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Distribuicao, formatarData, formatarMes, formatarMoeda, formatarMoedaComSinal, Medidor } from '../../shared'
import type { Retrospectiva } from '../import'

const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']

/** O ano em cartões que aparecem um depois do outro. Os números vêm prontos da api. */
export function RetrospectivaDoAno({ retrospectiva: r }: { retrospectiva: Retrospectiva }) {
  const guardou = r.sobra >= 0

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-6 lg:grid-cols-3">
      <Cartao indice={0} azul className="max-sm:faixa max-sm:faixa-final max-sm:-mt-[1.125rem] sm:rounded-3xl sm:p-6 lg:col-span-2">
        <span className="text-texto-suave">{guardou ? `Em ${r.ano}, sobrou` : `Em ${r.ano}, faltou`}</span>
        <span className={`text-4xl font-bold tracking-[-0.03em] tabular-nums sm:text-6xl ${guardou ? 'text-entrada' : 'text-saida'}`}>
          {formatarMoeda(Math.abs(r.sobra))}
        </span>
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          <Par rotulo="Entrou" valor={formatarMoedaComSinal(r.entradas, 'entrada')} cor="text-entrada" />
          <Par rotulo="Saiu" valor={formatarMoedaComSinal(r.saidas, 'saida')} cor="text-saida" />
          {r.investido > 0 && <Par rotulo="Foi para investimentos" valor={formatarMoeda(r.investido)} />}
        </dl>
        <span className="text-sm text-texto-suave">
          {r.meses === 1 ? '1 mês' : `${r.meses} meses`} com extrato neste ano
        </span>
      </Cartao>

      <Cartao indice={1}>
        <Medidor
          valor={r.percentualGuardado}
          rotulo="Das entradas do ano ficaram com você"
          centro={r.percentualGuardado === null ? '—' : `${r.percentualGuardado}%`}
          cor={guardou ? 'text-entrada' : 'text-saida'}
        />
      </Cartao>

      <Destaque indice={2} icone={Crown} titulo="Mês mais caro">
        <strong className="first-letter:uppercase">{formatarMes(r.mesMaisCaro.ano, r.mesMaisCaro.mes)}</strong>
        <span className="tabular-nums">{formatarMoeda(r.mesMaisCaro.valor)} de saídas</span>
      </Destaque>
      <Destaque indice={3} icone={Leaf} titulo="Mês mais econômico">
        <strong className="first-letter:uppercase">{formatarMes(r.mesMaisEconomico.ano, r.mesMaisEconomico.mes)}</strong>
        <span className="tabular-nums">{formatarMoeda(r.mesMaisEconomico.valor)} de saídas</span>
      </Destaque>
      {r.diaDaSemana !== null && (
        <Destaque indice={4} icone={CalendarHeart} titulo="Dia que mais gastou">
          <strong className="first-letter:uppercase">{DIAS[r.diaDaSemana]}</strong>
          <span>somando o ano todo</span>
        </Destaque>
      )}

      {r.categorias.length > 0 && (
        <Cartao indice={5} titulo="As categorias do ano" className="lg:col-span-2">
          <Distribuicao rotulo="Categorias do ano" partes={r.categorias.map((c) => ({ rotulo: c.categoria, valor: c.valor }))} formatar={formatarMoeda} />
        </Cartao>
      )}

      <div className="flex flex-col gap-4 sm:gap-6">
        {r.maiorGasto && (
          <Destaque indice={6} icone={Receipt} titulo="Maior gasto">
            <strong className="break-words">{r.maiorGasto.descricao}</strong>
            <span className="tabular-nums">
              {formatarMoeda(Math.abs(r.maiorGasto.valor))} em {formatarData(r.maiorGasto.data)}
            </span>
          </Destaque>
        )}
        {r.lugarMaisFrequente && (
          <Destaque indice={7} icone={MapPin} titulo="Onde mais voltou">
            <strong className="break-words">{r.lugarMaisFrequente.descricao}</strong>
            <span className="tabular-nums">
              {r.lugarMaisFrequente.vezes} vezes, {formatarMoeda(r.lugarMaisFrequente.total)} no total
            </span>
          </Destaque>
        )}
      </div>
    </div>
  )
}

function Cartao({ indice, titulo, azul = false, className = '', children }: { indice: number; titulo?: string; /** O número do ano, no bloco azul. */ azul?: boolean; className?: string; children: ReactNode }) {
  return (
    <motion.section
      aria-label={titulo}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: indice * 0.08, ease: [0.22, 1, 0.36, 1] }}
      className={`flex flex-col justify-center gap-4 ${azul ? 'azul' : 'rounded-2xl border border-borda bg-superficie p-4 sm:p-6'} ${className}`}
    >
      {titulo && <h3 className="titulo-do-cartao">{titulo}</h3>}
      {children}
    </motion.section>
  )
}

function Destaque({ indice, icone: Icone, titulo, children }: { indice: number; icone: LucideIcon; titulo: string; children: ReactNode }) {
  return (
    <Cartao indice={indice}>
      <h3 className="flex items-center gap-2 titulo-do-cartao">
        <Icone aria-hidden className="size-4 opacity-70" />
        {titulo}
      </h3>
      <p className="flex flex-col gap-1 text-lg">{children}</p>
    </Cartao>
  )
}

function Par({ rotulo, valor, cor = 'text-texto' }: { rotulo: string; valor: string; cor?: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-sm text-texto-suave">{rotulo}</dt>
      <dd className={`font-semibold tabular-nums ${cor}`}>{valor}</dd>
    </div>
  )
}
