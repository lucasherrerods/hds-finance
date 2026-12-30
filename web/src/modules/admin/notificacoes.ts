import { ativarAparelho, buscarNotificacoes, desativarAparelho, type TipoDeAviso } from './api'

/**
 * - desligada: o servidor não tem as chaves, então não há o que oferecer.
 * - instalar: o iPhone só notifica o site que está na Tela de Início.
 * - bloqueada: a pessoa negou a permissão, e só ela muda isso nos ajustes do navegador.
 */
export type SituacaoDasNotificacoes = 'desligada' | 'instalar' | 'sem-suporte' | 'bloqueada' | 'inativa' | 'ativa'

export type EstadoDasNotificacoes = { situacao: SituacaoDasNotificacoes; chave: string | null; desligados: TipoDeAviso[]; comBanco?: boolean }

const NAO_DEU = 'Não foi possível ativar as notificações neste aparelho. Tente de novo.'

const temSuporte = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

// O iPad se apresenta como Mac, mas nenhum Mac tem tela de toque.
const ehDaApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

async function inscricaoAtual(): Promise<PushSubscription | null> {
  if (!temSuporte()) return null
  const registro = await navigator.serviceWorker.getRegistration()
  return (await registro?.pushManager.getSubscription()) ?? null
}

export async function lerNotificacoes(): Promise<{ ok: true; estado: EstadoDasNotificacoes } | { ok: false; mensagem: string }> {
  const resposta = await buscarNotificacoes()
  if (!resposta.ok) return resposta
  const { chavePublica: chave, aparelhos, desligados, comBanco } = resposta.notificacoes
  return { ok: true, estado: { chave, desligados, comBanco, situacao: await situacaoAtual(chave, aparelhos) } }
}

async function situacaoAtual(chave: string | null, aparelhos: string[]): Promise<SituacaoDasNotificacoes> {
  if (!chave) return 'desligada'
  if (!temSuporte()) return ehDaApple() ? 'instalar' : 'sem-suporte'
  if (Notification.permission === 'denied') return 'bloqueada'
  const inscricao = await inscricaoAtual().catch(() => null)
  return inscricao && aparelhos.includes(inscricao.endpoint) ? 'ativa' : 'inativa'
}

/** Chamar direto do clique: o navegador só pergunta da permissão em resposta a um toque. */
export async function ativarNotificacoes(chave: string): Promise<{ ok: true; situacao: SituacaoDasNotificacoes } | { ok: false; mensagem: string }> {
  try {
    const permissao = await Notification.requestPermission()
    if (permissao !== 'granted') return { ok: true, situacao: permissao === 'denied' ? 'bloqueada' : 'inativa' }

    await navigator.serviceWorker.register('/avisos.js')
    const registro = await navigator.serviceWorker.ready
    // Uma inscrição antiga pode ser de outra conta que usou este navegador: um endereço novo garante que os avisos dela não chegam aqui.
    await (await registro.pushManager.getSubscription())?.unsubscribe()
    const inscricao = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave })
    const { p256dh = '', auth = '' } = inscricao.toJSON().keys ?? {}
    const resposta = await ativarAparelho({ endereco: inscricao.endpoint, chavePublica: p256dh, segredo: auth })
    if (resposta.ok) return { ok: true, situacao: 'ativa' }
    await inscricao.unsubscribe()
    return resposta
  } catch {
    return { ok: false, mensagem: NAO_DEU }
  }
}

/** Também vale ao sair da conta: sem sessão, este aparelho não deve mais mostrar avisos dela. */
export async function desativarNotificacoes(): Promise<void> {
  try {
    const inscricao = await inscricaoAtual()
    if (!inscricao) return
    await desativarAparelho(inscricao.endpoint)
    await inscricao.unsubscribe()
  } catch {
    // Sem a inscrição no navegador, o servidor esquece o endereço na próxima vez que tentar usá-lo.
  }
}
