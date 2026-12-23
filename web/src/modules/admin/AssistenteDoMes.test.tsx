import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AssistenteDoMes } from './AssistenteDoMes'

vi.mock('./api', () => ({ buscarAnalise: vi.fn(), perguntar: vi.fn() }))
const api = await import('./api')

const outubro = { ano: 2026, mes: 10 }

beforeEach(() => {
  vi.mocked(api.buscarAnalise).mockResolvedValue({
    ok: true,
    analise: {
      ano: 2026,
      mes: 10,
      comentario: 'Supermercado pesou mais.',
      alertas: [{ tipo: 'GastoAcimaDaMedia', assunto: 'Supermercado', valor: 500, referencia: 300, texto: 'Supermercado: R$ 500,00, acima da média de R$ 300,00.' }],
    },
  })
})

afterEach(() => vi.resetAllMocks())

function abrir() {
  render(<AssistenteDoMes mes={outubro} />)
  fireEvent.click(screen.getByRole('button', { name: 'Assistente' }))
}

describe('AssistenteDoMes', () => {
  it('abre em tela cheia sem pedir nada à IA; a análise só vem no botão', async () => {
    abrir()

    expect(screen.getByRole('dialog', { name: 'Assistente' })).toBeInTheDocument()
    expect(api.buscarAnalise).not.toHaveBeenCalled()

    fireEvent.click(screen.getAllByRole('button', { name: 'Analisar outubro de 2026' })[0])
    expect(api.buscarAnalise).toHaveBeenCalledWith(outubro)
    expect(await screen.findByText('Supermercado pesou mais.')).toBeInTheDocument()
    expect(screen.getByText(/acima da média de R\$ 300,00/)).toBeInTheDocument()
  })

  it('sem comentário da IA, mantém o que as contas mostram', async () => {
    vi.mocked(api.buscarAnalise).mockResolvedValue({ ok: true, analise: { ano: 2026, mes: 10, comentario: null, alertas: [] } })
    abrir()
    fireEvent.click(screen.getAllByRole('button', { name: 'Analisar outubro de 2026' })[0])

    expect(await screen.findByText(/A IA não comentou agora/)).toBeInTheDocument()
    expect(screen.getByText(/Nenhum gasto fora do padrão/)).toBeInTheDocument()
  })

  it('a análise não volta para a IA na pergunta seguinte', async () => {
    vi.mocked(api.perguntar).mockResolvedValue({ ok: true, resposta: 'Foram R$ 300,00.' })
    abrir()
    fireEvent.click(screen.getAllByRole('button', { name: 'Analisar outubro de 2026' })[0])
    await screen.findByText('Supermercado pesou mais.')

    escrever('quanto gastei?')

    await screen.findByText('Foram R$ 300,00.')
    expect(api.perguntar).toHaveBeenCalledWith('quanto gastei?', [])
  })

  it('mostra as assinaturas numa lista e sugere a próxima pergunta', async () => {
    vi.mocked(api.perguntar).mockResolvedValue({
      ok: true,
      resposta: 'Você tem 1 assinatura.',
      itens: [{ nome: 'Netflix', categoria: 'Streaming de vídeo', valor: 40 }],
      proximas: ['Como posso gastar menos no próximo mês?'],
    })
    abrir()
    fireEvent.click(screen.getAllByRole('button', { name: 'Quais são minhas assinaturas?' })[0])

    expect(await screen.findByText('Netflix')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Como posso gastar menos no próximo mês?' }))
    await vi.waitFor(() => expect(api.perguntar).toHaveBeenCalledTimes(2))
  })

  function escrever(texto: string) {
    fireEvent.change(screen.getByLabelText('Pergunte'), { target: { value: texto } })
    fireEvent.keyDown(screen.getByLabelText('Pergunte'), { key: 'Enter' })
  }

  it('ao perguntar, a conversa mostra a pergunta e a resposta', async () => {
    vi.mocked(api.perguntar).mockResolvedValue({ ok: true, resposta: 'Alimentação: R$ 300,00 em 2026.' })
    abrir()

    fireEvent.change(screen.getByLabelText('Pergunte'), { target: { value: 'quanto gastei com comida?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Perguntar' }))

    const conversa = screen.getByRole('log', { name: 'Conversa' })
    expect(conversa).toHaveTextContent('quanto gastei com comida?')
    expect(screen.getByRole('status', { name: 'Pensando' })).toBeInTheDocument()
    expect(await screen.findByText('Alimentação: R$ 300,00 em 2026.')).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: 'Pensando' })).not.toBeInTheDocument()
    expect(api.perguntar).toHaveBeenCalledWith('quanto gastei com comida?', [])
  })

  it('a pergunta seguinte leva a conversa, sem as falhas', async () => {
    vi.mocked(api.perguntar)
      .mockResolvedValueOnce({ ok: true, resposta: 'Foram R$ 300,00.' })
      .mockResolvedValueOnce({ ok: false, mensagem: 'Sem conexão.' })
      .mockResolvedValueOnce({ ok: true, resposta: 'Segure os presentes.' })
    abrir()

    escrever('quanto gastei?')
    await screen.findByText('Foram R$ 300,00.')
    escrever('e agora?')
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão.')
    escrever('o que recomenda?')
    await screen.findByText('Segure os presentes.')

    expect(api.perguntar).toHaveBeenLastCalledWith('o que recomenda?', [
      { daPessoa: true, texto: 'quanto gastei?' },
      { daPessoa: false, texto: 'Foram R$ 300,00.' },
      { daPessoa: true, texto: 'e agora?' },
    ])
  })

  it('Shift+Enter não envia', () => {
    abrir()

    fireEvent.change(screen.getByLabelText('Pergunte'), { target: { value: 'uma linha' } })
    fireEvent.keyDown(screen.getByLabelText('Pergunte'), { key: 'Enter', shiftKey: true })

    expect(api.perguntar).not.toHaveBeenCalled()
  })

  it('fechar e abrir continua a mesma conversa', async () => {
    vi.mocked(api.perguntar).mockResolvedValue({ ok: true, resposta: 'Foram R$ 300,00.' })
    abrir()
    escrever('quanto gastei?')
    await screen.findByText('Foram R$ 300,00.')

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Assistente' }))

    expect(screen.getByText('Foram R$ 300,00.')).toBeInTheDocument()
  })

  it('a pergunta pronta pergunta com um clique', async () => {
    vi.mocked(api.perguntar).mockResolvedValue({ ok: true, resposta: 'Onde mais saiu dinheiro…' })
    abrir()

    fireEvent.click(screen.getAllByRole('button', { name: 'Onde mais gastei nos últimos 3 meses?' })[0])

    expect(await screen.findByText('Onde mais saiu dinheiro…')).toBeInTheDocument()
    expect(api.perguntar).toHaveBeenCalledWith('Onde mais gastei nos últimos 3 meses?', [])
  })
})
