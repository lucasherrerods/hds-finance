import { formatarMesCurto } from '../../shared'
import type { Carteira, ResumoMensal, TransacaoCategorizada } from '../import'

export type ResumoDosInvestimentos = {
  aplicado: number
  resgatado: number
  liquido: number
  /** Quanto do que entrou no período foi para investimento, em %. Null sem entradas ou sem aplicação líquida. */
  taxaDeInvestimento: number | null
  mesesComAplicacao: number
  maiorAplicacao: { ano: number; mes: number; valor: number } | null
}

const centavos = (valor: number) => Math.round(valor * 100) / 100

/** Tudo sai do que a api calculou por mês; aqui só se juntam os meses do período. */
export function resumoDosInvestimentos(meses: ResumoMensal[]): ResumoDosInvestimentos {
  const aplicado = centavos(meses.reduce((s, m) => s + m.investimentos.aplicado, 0))
  const resgatado = centavos(meses.reduce((s, m) => s + m.investimentos.resgatado, 0))
  const liquido = centavos(aplicado - resgatado)
  const entradas = meses.reduce((s, m) => s + m.entradas, 0)
  const comAplicacao = meses.filter((m) => m.investimentos.aplicado > 0)
  const maior = comAplicacao.toSorted((a, b) => b.investimentos.aplicado - a.investimentos.aplicado)[0]
  return {
    aplicado,
    resgatado,
    liquido,
    taxaDeInvestimento: entradas > 0 && liquido > 0 ? Math.round((liquido / entradas) * 1000) / 10 : null,
    mesesComAplicacao: comAplicacao.length,
    maiorAplicacao: maior ? { ano: maior.ano, mes: maior.mes, valor: maior.investimentos.aplicado } : null,
  }
}

/** Cada classe com rótulo e cor; a lista e o gráfico usam a mesma, para baterem. */
export const classes = [
  { chave: 'rendaFixa', classe: 'RendaFixa', rotulo: 'Renda fixa', cor: 'var(--color-grafico-1)' },
  { chave: 'rendaVariavel', classe: 'RendaVariavel', rotulo: 'Renda variável', cor: 'var(--color-grafico-2)' },
] as const

export type TotaisDaCarteira = { rendaFixa: number; rendaVariavel: number; total: number }

/** Produto zerado (ou com resgate maior que o aplicado, pelo rendimento) não puxa a classe para baixo. */
export function totaisDaCarteira(carteira: Carteira): TotaisDaCarteira {
  const daClasse = (classe: string) =>
    centavos(carteira.produtos.filter((p) => p.classe === classe && p.aplicado > 0).reduce((s, p) => s + p.aplicado, 0))
  const rendaFixa = daClasse('RendaFixa')
  const rendaVariavel = daClasse('RendaVariavel')
  return { rendaFixa, rendaVariavel, total: centavos(rendaFixa + rendaVariavel) }
}

export type PontoDaEvolucao = { rotulo: string; rendaFixa: number; rendaVariavel: number }

export function dadosDaEvolucao(carteira: Carteira): PontoDaEvolucao[] {
  return carteira.porMes.map((m) => ({
    rotulo: formatarMesCurto(m.ano, m.mes),
    rendaFixa: Math.max(m.rendaFixa, 0),
    rendaVariavel: Math.max(m.rendaVariavel, 0),
  }))
}

export type ItemDasMovimentacoes =
  | { tipo: 'movimento'; transacao: TransacaoCategorizada }
  | { tipo: 'troca'; data: string; quantidade: number; liquido: number }

/** Resgate e aplicação no mesmo dia viram uma linha só: é dinheiro mudando de lugar, não saindo da conta. */
export function agruparTrocas(movimentacoes: TransacaoCategorizada[]): ItemDasMovimentacoes[] {
  const porDia = new Map<string, TransacaoCategorizada[]>()
  for (const t of movimentacoes) porDia.set(t.data, [...(porDia.get(t.data) ?? []), t])
  const itens: ItemDasMovimentacoes[] = []
  for (const [data, doDia] of porDia) {
    const troca = doDia.some((t) => t.valor > 0) && doDia.some((t) => t.valor < 0)
    if (troca) itens.push({ tipo: 'troca', data, quantidade: doDia.length, liquido: centavos(doDia.reduce((s, t) => s + t.valor, 0)) })
    else itens.push(...doDia.map((transacao) => ({ tipo: 'movimento' as const, transacao })))
  }
  return itens
}

const MOVIMENTACAO_INTERNA = 'Investimentos e transferências'

/** Aplicações, resgates e transferências entre contas próprias, da mais nova para a mais antiga. */
export function movimentacoesDeInvestimento(transacoes: TransacaoCategorizada[]): TransacaoCategorizada[] {
  return transacoes.filter((t) => t.categoria === MOVIMENTACAO_INTERNA && !t.noCartao).toSorted((a, b) => b.data.localeCompare(a.data))
}

/** Quanto aplicar por mês para a sequência contar. */
export const META_MENSAL = 1500

const liquidoDo = (m: ResumoMensal) => centavos(m.investimentos.aplicado - m.investimentos.resgatado)

export type Sequencia = { atual: number; recorde: number }

/**
 * Meses seguidos com aplicado líquido na meta. O último mês sem nenhuma aplicação fica de fora:
 * costuma ser o mês em andamento, e ainda dá tempo de aplicar.
 */
export function sequenciaDeAplicacao(meses: ResumoMensal[], meta = META_MENSAL): Sequencia {
  const ultimo = meses.at(-1)
  const contados = ultimo && ultimo.investimentos.aplicado === 0 ? meses.slice(0, -1) : meses
  let atual = 0
  let recorde = 0
  for (const m of contados) {
    atual = liquidoDo(m) >= meta ? atual + 1 : 0
    recorde = Math.max(recorde, atual)
  }
  return { atual, recorde }
}

export type PeriodoDosProventos = 'mes' | 'ano' | 'todos'

export type ProventosDoPeriodo = { total: number; porAtivo: { ativo: string; valor: number }[] }

/** Soma os proventos do mês, do ano ou de todo o histórico, por ativo, do que mais pagou para o que menos pagou. */
export function proventosDoPeriodo(
  proventos: Carteira['proventos'],
  periodo: PeriodoDosProventos,
  referencia: { ano: number; mes: number },
): ProventosDoPeriodo {
  const ano = String(referencia.ano)
  const mes = `${ano}-${String(referencia.mes).padStart(2, '0')}`
  const doPeriodo = proventos.filter((p) => periodo === 'todos' || p.data.startsWith(periodo === 'ano' ? ano : mes))
  const porAtivo = new Map<string, number>()
  for (const p of doPeriodo) porAtivo.set(p.ativo, (porAtivo.get(p.ativo) ?? 0) + p.valor)
  return {
    total: centavos(doPeriodo.reduce((s, p) => s + p.valor, 0)),
    porAtivo: [...porAtivo].map(([ativo, valor]) => ({ ativo, valor: centavos(valor) })).sort((a, b) => b.valor - a.valor),
  }
}
