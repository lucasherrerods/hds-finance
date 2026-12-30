import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AvisosNoAparelho } from './AvisosNoAparelho'
import { desativarNotificacoes } from './notificacoes'

vi.mock('./api', () => ({ buscarNotificacoes: vi.fn(), ligarAviso: vi.fn(), testarNotificacao: vi.fn(), ativarAparelho: vi.fn(), desativarAparelho: vi.fn() }))
const api = await import('./api')

const ENDERECO = 'https://push.exemplo/novo'

function criarInscricao(endpoint: string) {
  return { endpoint, unsubscribe: vi.fn().mockResolvedValue(true), toJSON: () => ({ keys: { p256dh: 'chave-do-aparelho', auth: 'segredo' } }) }
}

/** Um navegador com push: guarda a inscrição como o de verdade. */
function comPush({ permissao = 'default', resposta = 'granted', inscricao = null as ReturnType<typeof criarInscricao> | null } = {}) {
  const pushManager = {
    getSubscription: vi.fn(async () => inscricao),
    subscribe: vi.fn(async (_opcoes: unknown) => (inscricao = criarInscricao(ENDERECO))),
  }
  const registro = { pushManager }
  vi.stubGlobal('PushManager', class {})
  vi.stubGlobal('Notification', { permission: permissao, requestPermission: vi.fn().mockResolvedValue(resposta) })
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { register: vi.fn(), ready: Promise.resolve(registro), getRegistration: async () => registro },
  })
  return pushManager
}

const servidor = (chavePublica: string | null, aparelhos: string[] = []) =>
  vi.mocked(api.buscarNotificacoes).mockResolvedValue({ ok: true, notificacoes: { chavePublica, aparelhos, desligados: ['Semana'] } })

beforeEach(() => {
  vi.mocked(api.ativarAparelho).mockResolvedValue({ ok: true })
  vi.mocked(api.desativarAparelho).mockResolvedValue({ ok: true })
})

afterEach(() => {
  vi.resetAllMocks()
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'serviceWorker')
  Reflect.deleteProperty(globalThis, 'PushManager')
  Reflect.deleteProperty(globalThis, 'Notification')
})

describe('AvisosNoAparelho', () => {
  it('some quando o servidor não tem notificações', async () => {
    comPush()
    servidor(null)
    const { container } = render(<AvisosNoAparelho />)

    await vi.waitFor(() => expect(api.buscarNotificacoes).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  it('ativa o aparelho com a chave do servidor e depois desativa', async () => {
    const push = comPush()
    servidor('chave-do-servidor')
    render(<AvisosNoAparelho />)

    fireEvent.click(await screen.findByRole('button', { name: 'Ativar notificações' }))

    expect(await screen.findByText(/recebe os avisos da sua conta/i)).toBeInTheDocument()
    expect(push.subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: 'chave-do-servidor' })
    expect(api.ativarAparelho).toHaveBeenCalledWith({ endereco: ENDERECO, chavePublica: 'chave-do-aparelho', segredo: 'segredo' })

    fireEvent.click(screen.getByRole('button', { name: 'Desativar' }))

    expect(await screen.findByRole('button', { name: 'Ativar notificações' })).toBeInTheDocument()
    expect(api.desativarAparelho).toHaveBeenCalledWith(ENDERECO)
  })

  it('a inscrição de outra conta neste navegador não conta como ativa e é trocada ao ativar', async () => {
    const antiga = criarInscricao('https://push.exemplo/outra-conta')
    comPush({ permissao: 'granted', inscricao: antiga })
    servidor('chave')
    render(<AvisosNoAparelho />)

    fireEvent.click(await screen.findByRole('button', { name: 'Ativar notificações' }))

    expect(await screen.findByRole('button', { name: 'Desativar' })).toBeInTheDocument()
    expect(antiga.unsubscribe).toHaveBeenCalled()
  })

  it('já vem ativa quando o servidor conhece este aparelho', async () => {
    comPush({ permissao: 'granted', inscricao: criarInscricao(ENDERECO) })
    servidor('chave', [ENDERECO])
    render(<AvisosNoAparelho />)

    expect(await screen.findByRole('button', { name: 'Desativar' })).toBeInTheDocument()
  })

  it('liga e desliga cada aviso, e volta atrás quando o servidor recusa', async () => {
    comPush({ permissao: 'granted', inscricao: criarInscricao(ENDERECO) })
    servidor('chave', [ENDERECO])
    vi.mocked(api.ligarAviso).mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, mensagem: 'Não mudou.' })
    render(<AvisosNoAparelho />)

    const semana = await screen.findByRole('switch', { name: 'Resumo da semana' })
    const dia = screen.getByRole('switch', { name: 'Seu dia' })
    expect(semana).not.toBeChecked()
    expect(dia).toBeChecked()

    fireEvent.click(semana)
    expect(semana).toBeChecked()
    expect(api.ligarAviso).toHaveBeenCalledWith('Semana', true)

    fireEvent.click(dia)
    expect(await screen.findByRole('alert')).toHaveTextContent('Não mudou.')
    expect(dia).toBeChecked()
  })

  it('explica o que fazer quando a pessoa nega a permissão', async () => {
    const push = comPush({ resposta: 'denied' })
    servidor('chave')
    render(<AvisosNoAparelho />)

    fireEvent.click(await screen.findByRole('button', { name: 'Ativar notificações' }))

    expect(await screen.findByText(/estão bloqueadas/i)).toBeInTheDocument()
    expect(push.subscribe).not.toHaveBeenCalled()
  })

  it('mostra o erro e desfaz a inscrição quando o servidor recusa', async () => {
    comPush()
    servidor('chave')
    vi.mocked(api.ativarAparelho).mockResolvedValue({ ok: false, mensagem: 'Não deu.' })
    render(<AvisosNoAparelho />)

    fireEvent.click(await screen.findByRole('button', { name: 'Ativar notificações' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Não deu.')
    expect(screen.getByRole('button', { name: 'Ativar notificações' })).toBeInTheDocument()
  })

  it('no iPhone fora da Tela de Início, ensina a instalar', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)')
    servidor('chave')
    render(<AvisosNoAparelho />)

    expect(await screen.findByText(/adicionar à tela de início/i)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('ao sair da conta sem notificações, não chama o servidor nem falha', async () => {
    await desativarNotificacoes()

    expect(api.desativarAparelho).not.toHaveBeenCalled()
  })

  it('o teste diz quando nenhum aparelho recebeu', async () => {
    comPush({ permissao: 'granted', inscricao: criarInscricao(ENDERECO) })
    servidor('chave-do-servidor', [ENDERECO])
    vi.mocked(api.testarNotificacao).mockResolvedValue({ ok: true, recebido: false })
    render(<AvisosNoAparelho />)

    fireEvent.click(await screen.findByRole('button', { name: 'Enviar um teste' }))

    expect(await screen.findByText(/nenhum aparelho recebeu/i)).toBeInTheDocument()
    expect(screen.queryByRole('switch', { name: 'Conexão com o banco' })).not.toBeInTheDocument()
  })
})
