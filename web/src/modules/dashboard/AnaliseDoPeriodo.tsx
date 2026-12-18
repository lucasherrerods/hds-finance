import { Distribuicao, formatarMoeda, Medidor, Ranking } from '../../shared'
import type { ResumoMensal } from '../import'
import { Cartao } from './Cartao'
import { gruposDoPeriodo, percentualGuardado, variacaoDosGrupos } from './evolucao'

type Props = { meses: ResumoMensal[]; entradas: number; saidas: number }

/** Quanto sobrou da renda, para onde foi o dinheiro e o que mais mudou entre o começo e o fim do período. */
export function AnaliseDoPeriodo({ meses, entradas, saidas }: Props) {
  const guardado = percentualGuardado(entradas, saidas)
  const grupos = gruposDoPeriodo(meses)
  const variacoes = variacaoDosGrupos(meses)

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-6 lg:grid-cols-3">
      <Cartao titulo="Quanto sobrou da renda" className="justify-between">
        <Medidor
          valor={guardado}
          rotulo="Das entradas do período"
          centro={guardado === null ? '—' : `${guardado}%`}
          detalhe={guardado !== null && guardado < 0 ? 'Saiu mais do que entrou' : undefined}
          cor={guardado !== null && guardado < 0 ? 'text-saida' : 'text-entrada'}
        />
      </Cartao>
      <Cartao titulo="Para onde foi o dinheiro" className="lg:col-span-2">
        {grupos.length ? (
          <Distribuicao rotulo="Gastos do período por grupo" partes={grupos.map((g) => ({ rotulo: g.grupo, valor: g.valor }))} formatar={formatarMoeda} />
        ) : (
          <p className="text-texto-suave">Nenhum gasto no período.</p>
        )}
      </Cartao>
      {variacoes.length > 0 && (
        <Cartao titulo="O que mais mudou" className="lg:col-span-3">
          <p className="max-w-[60ch] text-sm text-texto-suave">Média por mês na primeira metade do período contra a da segunda.</p>
          <Ranking
            rotulo="Grupos que mais mudaram"
            subirEBom={false}
            formatar={formatarMoeda}
            itens={variacoes.map((v) => ({
              rotulo: v.grupo,
              valor: v.diferenca,
              detalhe: `${formatarMoeda(v.antes)} → ${formatarMoeda(v.depois)} por mês`,
            }))}
          />
        </Cartao>
      )}
    </div>
  )
}
