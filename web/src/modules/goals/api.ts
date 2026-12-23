import { chamarAdmin, MENSAGEM_SEM_SERVIDOR, mensagemDoProblema } from '../../shared'

export type TipoDeObjetivo = 'Outro' | 'Reserva' | 'Viagem' | 'Casa' | 'Carro' | 'Estudo' | 'Compra'

/** O que a pessoa preenche. `porMes` é quanto ela pretende guardar por mês. */
export type DadosDoObjetivo = {
  nome: string
  meta: number
  guardado: number
  /** AAAA-MM-DD */
  prazo: string | null
  porMes: number | null
  tipo: TipoDeObjetivo
}

export type Objetivo = DadosDoObjetivo & {
  id: number
  falta: number
  percentual: number
  realizado: boolean
  porMesNecessario: number | null
  /** Nulo sem prazo ou sem plano por mês. */
  chegaNoPrazo: boolean | null
  /** O mês em que o plano completa a meta. */
  previsao: string | null
  vencido: boolean
}

type Falha = { ok: false; mensagem: string }

export async function buscarObjetivos(): Promise<{ ok: true; objetivos: Objetivo[] } | Falha> {
  const resposta = await chamarAdmin('/objetivos')
  if (!resposta) return { ok: false, mensagem: MENSAGEM_SEM_SERVIDOR }
  if (resposta.ok) return { ok: true, objetivos: (await resposta.json()) as Objetivo[] }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível ler os objetivos.') }
}

/** Com id, muda o que existe; sem ele, cria. */
export const salvarObjetivo = (dados: DadosDoObjetivo, id?: number) =>
  mandar(id === undefined ? '/objetivos' : `/objetivos/${id}`, id === undefined ? 'POST' : 'PUT', dados, 'Não foi possível salvar o objetivo.')

/** Valor negativo tira do objetivo. */
export const guardarNoObjetivo = (id: number, valor: number) =>
  mandar(`/objetivos/${id}/guardar`, 'POST', { valor }, 'Não foi possível mudar o valor guardado.')

export const apagarObjetivo = (id: number) => mandar(`/objetivos/${id}`, 'DELETE', undefined, 'Não foi possível apagar o objetivo.')

async function mandar(caminho: string, method: string, corpo: unknown, padrao: string): Promise<{ ok: true } | Falha> {
  const resposta = await chamarAdmin(caminho, {
    method,
    ...(corpo === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }),
  })
  if (!resposta) return { ok: false, mensagem: MENSAGEM_SEM_SERVIDOR }
  return resposta.ok ? { ok: true } : { ok: false, mensagem: await mensagemDoProblema(resposta, padrao) }
}
