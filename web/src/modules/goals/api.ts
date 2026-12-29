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
  /** Os papéis de renda fixa vinculados: com algum, o guardado é o valor deles na posição da B3. */
  titulos: string[]
  /** Quanto da renda fixa do aporte vai para cá: com ele, o `porMes` é calculado pela api. */
  percentualDaRendaFixa: number | null
  links: LinkDoObjetivo[]
}

/** `foto`: a que a pessoa escolheu, reduzida, como data URL. */
export type LinkDoObjetivo = { endereco: string; nome: string | null; foto?: string | null }

export type TituloParaVincular = { titulo: string; nome: string; vencimento: string | null; valor: number; objetivoId: number | null }

/** `rendaFixaPorMes` é nula sem posição da B3 ou sem extrato. */
export type Vinculos = { titulos: TituloParaVincular[]; rendaFixaPorMes: number | null }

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

/** Nulo quando não deu para saber: o objetivo continua editável à mão. */
export async function buscarVinculos(): Promise<Vinculos | null> {
  const resposta = await chamarAdmin('/objetivos/vinculos')
  return resposta?.ok ? ((await resposta.json().catch(() => null)) as Vinculos | null) : null
}

/** `imagem` vem como data URL da api: o navegador não carrega nada do site. */
export type PreviaDoLink = { titulo: string | null; imagem: string | null }

const previas = new Map<string, PreviaDoLink>()

/** Fica na memória da página, para trocar de aba não visitar o site de novo. Nula quando ele não deixa ver. */
export async function buscarPrevia(endereco: string): Promise<PreviaDoLink | null> {
  const lida = previas.get(endereco)
  if (lida) return lida
  const resposta = await chamarAdmin('/objetivos/previa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endereco }) })
  const previa = resposta?.ok ? ((await resposta.json().catch(() => null)) as PreviaDoLink | null) : null
  if (!previa?.titulo && !previa?.imagem) return null
  previas.set(endereco, previa)
  return previa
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
