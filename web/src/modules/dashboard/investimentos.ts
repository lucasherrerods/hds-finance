import { formatarMesCurto } from '../../shared'
import type { AtivoDaCarteira, Carteira, ResumoMensal, TransacaoCategorizada } from '../import'

export type ResumoDosInvestimentos = {
  aplicado: number
  resgatado: number
  liquido: number
  /** Quanto do que entrou no período foi para investimento, em %. Null sem entradas ou sem aplicação líquida. */
  taxaDeInvestimento: number | null
}

const centavos = (valor: number) => Math.round(valor * 100) / 100

/** Tudo sai do que a api calculou por mês; aqui só se juntam os meses do período. */
export function resumoDosInvestimentos(meses: ResumoMensal[]): ResumoDosInvestimentos {
  const aplicado = centavos(meses.reduce((s, m) => s + m.investimentos.aplicado, 0))
  const resgatado = centavos(meses.reduce((s, m) => s + m.investimentos.resgatado, 0))
  const liquido = centavos(aplicado - resgatado)
  const entradas = meses.reduce((s, m) => s + m.entradas, 0)
  return {
    aplicado,
    resgatado,
    liquido,
    taxaDeInvestimento: entradas > 0 && liquido > 0 ? Math.round((liquido / entradas) * 1000) / 10 : null,
  }
}

/** Cada classe com rótulo e cor; a lista e o gráfico usam a mesma, para baterem. */
export const classes = [
  { chave: 'rendaFixa', classe: 'RendaFixa', rotulo: 'Renda fixa', cor: 'var(--color-grafico-1)' },
  { chave: 'rendaVariavel', classe: 'RendaVariavel', rotulo: 'Renda variável', cor: 'var(--color-grafico-2)' },
] as const

/**
 * A página do ativo no Investidor10. O tipo vem do nome que a B3 dá, porque o final 11 serve para fundo, ETF e unit.
 * Recibo e direito de fundo (finais 12 a 15) abrem a página da cota.
 */
export function paginaDoAtivo({ codigo, nome, classe }: Pick<AtivoDaCarteira, 'codigo' | 'nome' | 'classe'>): string | null {
  const partes = classe === 'RendaVariavel' ? /^([A-Z][A-Z0-9]{3})(\d{1,2})$/.exec(codigo ?? '') : null
  if (!partes) return null
  const [, raiz, final] = partes
  const fundo = /\b(FII|FIAGRO|IMOB\w*|FDO INV)\b/i.test(nome)
  const tipo = /^3[1-59]$/.test(final) ? 'bdrs' : /\b(ETF|ISHARES|FUNDO DE [IÍ]NDICE)(?!\p{L})/iu.test(nome) ? 'etfs' : fundo ? 'fiis' : 'acoes'
  return `https://investidor10.com.br/${tipo}/${`${raiz}${tipo === 'fiis' && /^1[2-5]$/.test(final) ? '11' : final}`.toLowerCase()}/`
}

export type TotaisDaCarteira = { rendaFixa: number; rendaVariavel: number; total: number }

/** O que mostrar na carteira: a posição da B3, quando há, ou o que o extrato diz que foi aplicado. */
export function ativosDaCarteira(carteira: Carteira): AtivoDaCarteira[] {
  return (
    carteira.valor?.ativos ??
    carteira.produtos.filter((p) => p.aplicado > 0).map((p) => ({ nome: p.nome, codigo: null, classe: p.classe, quantidade: null, valor: p.aplicado, soNoExtrato: true }))
  )
}

/** `id` não se repete nem com dois CDBs de mesmo nome. */
export type AtivoComCor = AtivoDaCarteira & { id: string; cor: string }

/** Por classe e do maior para o menor, cada um num tom da cor da classe: a rosca e a lista usam os mesmos. */
export function ativosComCor(carteira: Carteira): AtivoComCor[] {
  const ativos = ativosDaCarteira(carteira)
  return classes.flatMap((c) => {
    const daClasse = ativos.filter((a) => a.classe === c.classe).toSorted((a, b) => b.valor - a.valor)
    const passo = 55 / Math.max(daClasse.length - 1, 1)
    return daClasse.map((a, i) => ({
      ...a,
      id: `${c.chave}-${i}-${a.codigo ?? a.titulo ?? a.nome}`,
      cor: i === 0 ? c.cor : `color-mix(in oklab, ${c.cor} ${Math.round(100 - i * passo)}%, var(--color-superficie))`,
    }))
  })
}

/** Quanto a carteira vale pela posição da B3; sem ela, quanto foi aplicado. */
export const valoresDaCarteira = (carteira: Carteira): TotaisDaCarteira => carteira.valor ?? totaisDaCarteira(carteira)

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


/** Aplicações, resgates e transferências entre contas próprias, da mais nova para a mais antiga. */
export function movimentacoesDeInvestimento(transacoes: TransacaoCategorizada[]): TransacaoCategorizada[] {
  return transacoes.filter((t) => t.investimento && !t.noCartao).toSorted((a, b) => b.data.localeCompare(a.data))
}

export type VisaoDosProventos = 'mes' | 'ano'

export type ProventosDoPeriodo = { chave: string; rotulo: string; total: number; itens: Carteira['proventos'] }

/** Os últimos períodos até o de referência, do mais antigo para o mais novo; os sem provento entram zerados. */
export function serieDeProventos(
  proventos: Carteira['proventos'],
  visao: VisaoDosProventos,
  { ano, mes }: { ano: number; mes: number },
  meses: number,
): ProventosDoPeriodo[] {
  const primeiroAno = Math.min(ano, ...proventos.map((p) => Number(p.data.slice(0, 4))))
  const periodos =
    visao === 'ano'
      ? Array.from({ length: ano - primeiroAno + 1 }, (_, i) => ({ chave: String(primeiroAno + i), rotulo: String(primeiroAno + i) }))
      : Array.from({ length: meses }, (_, i) => {
          const indice = ano * 12 + mes - 1 - (meses - 1 - i)
          const [a, m] = [Math.floor(indice / 12), (indice % 12) + 1]
          return { chave: `${a}-${String(m).padStart(2, '0')}`, rotulo: formatarMesCurto(a, m) }
        })
  return periodos.map((periodo) => {
    const itens = proventos.filter((p) => p.data.startsWith(periodo.chave)).toSorted((a, b) => b.data.localeCompare(a.data))
    return { ...periodo, total: centavos(itens.reduce((s, p) => s + p.valor, 0)), itens }
  })
}
