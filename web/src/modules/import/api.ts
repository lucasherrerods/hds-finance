import { formularioDoExtrato, type Ajuste } from './ajustes'
import { MENSAGEM_SEM_SERVIDOR, mensagemDoProblema } from '../../shared'

export type SaidasPorMeio = { naConta: number; noCartao: number; aConfirmar: number }

export type ResumoMensal = {
  ano: number
  mes: number
  entradas: number
  saidas: number
  resultado: number
  investimentosETransferencias: number
  saldoInicial: number | null
  saldoFinal: number | null
  gastosPorCategoria: GastoPorCategoria[]
  investimentos: Investimentos
  /** O que entrou emprestado: não é receita. */
  emprestimos?: number
  /** As saídas pelo meio de pagamento; as três somam `saidas`. */
  saidasPorMeio?: SaidasPorMeio
  /** Pagamento de fatura que saiu da conta no mês: fora de `saidas`, porque as compras já contaram. */
  faturaPaga?: number
}

/** O extrato da conta não traz rendimentos: é só o que saiu para investir e o que voltou. */
export type Investimentos = { aplicado: number; resgatado: number; aplicadoAcumulado: number }

export type GastoPorCategoria = {
  categoria: string
  valor: number
  /** O conjunto da categoria: Supermercado fica em Alimentação. */
  grupo?: string
}

/** Os grupos e as categorias de cada um, na ordem de escolha. */
export type GrupoDeCategoria = { nome: string; categorias: string[] }

export type ResumoDoExtrato = {
  transacoesNovas: number
  duplicadas: number
  meses: ResumoMensal[]
  painel: Painel | null
  transacoes: TransacaoCategorizada[]
  /** As que dá para escolher numa transação. */
  categorias: string[]
  grupos?: GrupoDeCategoria[]
  carteira?: Carteira
  /** Do ano mais recente para o mais antigo. */
  retrospectivas?: Retrospectiva[]
  /** Só do mês mais recente. */
  anomalias?: Anomalia[]
}

export type MesComValor = { ano: number; mes: number; valor: number }

/** O ano em poucos números. `diaDaSemana` vai de 0 (domingo) a 6 (sábado). */
export type Retrospectiva = {
  ano: number
  meses: number
  entradas: number
  saidas: number
  sobra: number
  percentualGuardado: number | null
  investido: number
  mesMaisCaro: MesComValor
  mesMaisEconomico: MesComValor
  categorias: GastoPorCategoria[]
  maiorGasto: TransacaoCategorizada | null
  lugarMaisFrequente: { descricao: string; vezes: number; total: number } | null
  diaDaSemana: number | null
}

/** `referencia` é o costume da categoria ou, na duplicada, o valor da primeira cobrança. */
export type Anomalia = {
  tipo: 'ForaDoPadrao' | 'PossivelDuplicada'
  chave: string
  data: string
  descricao: string
  categoria: string
  valor: number
  referencia: number
}

export type ClasseDeInvestimento = 'RendaFixa' | 'RendaVariavel'

/** Aplicado líquido de cada produto (o que saiu menos o que voltou): o extrato não traz cotação nem rendimento. */
export type Carteira = {
  produtos: { nome: string; classe: ClasseDeInvestimento; aplicado: number }[]
  /** Acumulado de cada classe até o fim de cada mês. */
  porMes: { ano: number; mes: number; rendaFixa: number; rendaVariavel: number }[]
  /** Cada provento da B3, em ordem de data. */
  proventos: { data: string; ativo: string; valor: number }[]
  totalDeProventos: number
  /** Só na conta, com a posição da B3 incluída. */
  valor?: ValorDaCarteira | null
}

/** Quanto a carteira valia na data do arquivo da B3. */
export type ValorDaCarteira = { data: string; total: number; rendaFixa: number; rendaVariavel: number; ativos: AtivoDaCarteira[] } & {
  /** Só dos ativos que têm rendimento conhecido. */
  rendimento?: RendimentoDaClasse | null
  rendimentoFixa?: RendimentoDaClasse | null
  rendimentoVariavel?: RendimentoDaClasse | null
}

/** `semDados`: quantos ativos da B3 ficaram fora da soma. */
export type RendimentoDaClasse = { aplicado: number; ganho: number; percentual: number; semDados: number }

/** Antes do imposto. `comProventos` soma ao ganho o que o ativo já pagou. */
export type Rendimento = {
  aplicado: number
  ganho: number
  percentual: number
  /** Só na bolsa. */
  precoMedio: number | null
  /** AAAA-MM-DD, só na renda fixa. */
  desde: string | null
  informado: boolean
  proventos: number
  comProventos: number
}

/** `soNoExtrato`: a B3 não trouxe, então o valor é o que foi aplicado. */
export type AtivoDaCarteira = {
  nome: string
  codigo: string | null
  classe: ClasseDeInvestimento
  quantidade: number | null
  valor: number
  soNoExtrato: boolean
  /** O código do CDB ou do título do Tesouro: separa dois com o mesmo nome. */
  titulo?: string | null
  /** AAAA-MM-DD */
  vencimento?: string | null
  /** Identifica o ativo na posição, para informar quanto custou. */
  chave?: string | null
  /** Nulo quando não se sabe quanto custou. */
  rendimento?: Rendimento | null
}

export type ResultadoDoEnvio = { ok: true; resumo: ResumoDoExtrato } | { ok: false; mensagem: string }

/** Com ajustes, a api refaz todas as contas: o front nunca soma nada. */
export async function enviarExtrato(arquivos: File[], ajustes: Ajuste[] = []): Promise<ResultadoDoEnvio> {
  const corpo = formularioDoExtrato(arquivos, ajustes)

  let resposta: Response
  try {
    resposta = await fetch(`${import.meta.env.VITE_URL_DA_API}/demonstracao/resumo`, { method: 'POST', body: corpo })
  } catch {
    return { ok: false, mensagem: MENSAGEM_SEM_SERVIDOR }
  }

  if (resposta.ok) {
    return { ok: true, resumo: (await resposta.json()) as ResumoDoExtrato }
  }

  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível ler o extrato.') }
}

export type PontoDoRitmo = { dia: number; acumuladoAtual: number | null; acumuladoAnterior: number | null }

/** diaDaSemana vai de 0 (domingo) a 6 (sábado); semana é a coluna do calendário do mês. */
export type GastoDoDia = { dia: number; diaDaSemana: number; semana: number; valor: number }

export type CategoriaComparada = {
  categoria: string
  atual: number
  anterior: number | null
  variacaoPercentual: number | null
  grupo?: string
}

export type TransacaoCategorizada = { data: string; descricao: string; categoria: string; valor: number; noCartao?: boolean; chave?: string; oculta?: boolean; banco?: 'Inter' | 'Nubank' | 'Itau' | 'BancoDoBrasil' | 'Santander'; grupo?: string; provisoria?: boolean; investimento?: boolean }

export type Painel = {
  ano: number
  mes: number
  gastoNoMes: number
  gastoNoMesAnterior: number | null
  variacaoPercentual: number | null
  mediaDiaria: number
  maiorGasto: GastoDoDia | null
  ritmo: PontoDoRitmo[]
  mapaDeCalor: GastoDoDia[]
  principaisCategorias: CategoriaComparada[]
  transacoesRecentes: TransacaoCategorizada[]
}
