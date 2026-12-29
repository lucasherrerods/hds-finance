import { chamarAdmin, MENSAGEM_SEM_SERVIDOR, mensagemDoProblema } from '../../shared'
import type { MensagemDoChat } from '../admin'

/** A renda fixa é uma linha só no planejador: o CDB de cada aporte nasce na corretora. */
export const RENDA_FIXA = 'RENDA_FIXA'

/** O que a pessoa mexeu; o que faltar usa o salvo ou o sugerido. As chaves são as das compras. */
export type PedidoDeAporte = {
  aporte?: number
  percentual?: number
  metas?: Record<string, number>
  /** Compras escolhidas à mão: cotas na bolsa, reais na renda fixa. */
  travados?: Record<string, number>
  /** Cotações corrigidas pela pessoa. */
  precos?: Record<string, number>
}

export type CompraDoAporte = {
  chave: string
  nome: string
  codigo: string | null
  preco: number | null
  precoDaCotacao: boolean
  valorHoje: number
  percentualHoje: number
  meta: number
  quantidade: number
  compra: number
  percentualDepois: number
  travado: boolean
}

export type Simulacao = {
  aporte: number
  percentual: number
  /** AAAA-MM */
  mesDaBase: string | null
  entradas: number | null
  sugerido: number | null
  /** O que o mês ainda deixa gastar. */
  livre: number | null
  dataDaPosicao: string
  totalHoje: number
  /** Negativa quando as compras travadas passam do aporte. */
  sobra: number
  compras: CompraDoAporte[]
}

export type ItemDoPlano = { nome: string; codigo: string | null; valor: number; quantidade: number; preco: number | null }

export type PlanoDeAporte = { id: number; data: string; aporte: number; motivo: string; itens: ItemDoPlano[] }

export type PlanosAcompanhados = { planos: PlanoDeAporte[]; precosDeHoje: Record<string, number> }

type Falha = { ok: false; mensagem: string }

export const simularAporte = (pedido: PedidoDeAporte) => chamar<Simulacao>('/aporte/simular', 'POST', pedido, 'Não foi possível calcular o aporte.')

/** Passa a ser o ponto de partida dos próximos meses. */
export const guardarMetas = (percentual: number, metas: Record<string, number>) =>
  chamar<null>('/aporte/configuracao', 'PUT', { percentual, metas }, 'Não foi possível guardar as metas.')

export const guardarPlano = (pedido: PedidoDeAporte, motivo: string) =>
  chamar<null>('/aporte/planos', 'POST', { pedido, motivo }, 'Não foi possível guardar o plano.')

export const buscarPlanos = () => chamar<PlanosAcompanhados>('/aporte/planos', 'GET', undefined, 'Não foi possível ler os planos.')

export const apagarPlano = (id: number) => chamar<null>(`/aporte/planos/${id}`, 'DELETE', undefined, 'Não foi possível apagar o plano.')

/** Para a IA, a api manda só códigos e porcentagens, nunca valores. */
export const explicarAporte = (pedido: PedidoDeAporte, pergunta: string, anteriores: MensagemDoChat[]) =>
  chamar<{ resposta: string }>('/assistente/aporte', 'POST', { pedido, pergunta, anteriores }, 'Não foi possível explicar o plano.')

async function chamar<T>(caminho: string, method: string, corpo: unknown, padrao: string): Promise<{ ok: true; dados: T } | Falha> {
  const resposta = await chamarAdmin(caminho, {
    method,
    ...(corpo === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }),
  })
  if (!resposta) return { ok: false, mensagem: MENSAGEM_SEM_SERVIDOR }
  if (!resposta.ok) return { ok: false, mensagem: await mensagemDoProblema(resposta, padrao) }
  return { ok: true, dados: (resposta.status === 204 ? null : await resposta.json()) as T }
}
