import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AvisosDoBanco, ConexaoComBanco } from './ConexaoComBanco'
import type { ConexaoDoBanco } from './api'

vi.mock('./api', () => ({ buscarConexaoDoBanco: vi.fn(), atualizarBanco: vi.fn() }))
const api = await import('./api')

const conectado: ConexaoDoBanco = {
  ligada: true, sucessoEm: '2026-12-29T11:05:00Z', bancoLidoEm: '2026-12-29T11:00:00Z', venceEm: null, problema: null, faturaQueNaoFechou: null,
}
const servidor = (parte: Partial<ConexaoDoBanco> = {}) =>
  vi.mocked(api.buscarConexaoDoBanco).mockResolvedValue({ ok: true, conexao: { ...conectado, ...parte } })

afterEach(() => vi.resetAllMocks())

describe('ConexaoComBanco', () => {
  it('não aparece em conta sem a conexão', async () => {
    servidor({ ligada: false })
    const { container } = render(<ConexaoComBanco aoAtualizar={vi.fn()} />)

    await vi.waitFor(() => expect(api.buscarConexaoDoBanco).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  it('atualiza na hora e conta o que chegou', async () => {
    servidor()
    vi.mocked(api.atualizarBanco).mockResolvedValue({ ok: true, novas: 2, muitoRecente: false })
    const aoAtualizar = vi.fn()
    render(<ConexaoComBanco aoAtualizar={aoAtualizar} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Atualizar' }))

    await vi.waitFor(() => expect(aoAtualizar).toHaveBeenCalledWith('2 transações novas do banco.'))
  })

  it('sem novidade não recarrega o histórico', async () => {
    servidor()
    vi.mocked(api.atualizarBanco).mockResolvedValue({ ok: true, novas: 0, muitoRecente: false })
    const aoAtualizar = vi.fn()
    render(<ConexaoComBanco aoAtualizar={aoAtualizar} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Atualizar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Nada de novo no banco.')
    expect(aoAtualizar).not.toHaveBeenCalled()
  })

  it('diz o que fazer quando a autorização venceu ou a fatura não bateu', async () => {
    servidor({ problema: 'AutorizacaoVencida', faturaQueNaoFechou: '2026-12-10' })
    render(<ConexaoComBanco aoAtualizar={vi.fn()} />)

    expect(await screen.findByText(/a autorização do banco venceu/i)).toBeInTheDocument()
    expect(screen.getByText(/10\/12\/2026 não bateu/)).toBeInTheDocument()
  })
})

describe('AvisosDoBanco', () => {
  it('fica fora da visão geral enquanto está tudo certo', async () => {
    servidor()
    const { container } = render(<AvisosDoBanco />)

    await vi.waitFor(() => expect(api.buscarConexaoDoBanco).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })

  it('aparece quando a conexão pede atenção', async () => {
    servidor({ problema: 'AutorizacaoVencida' })
    render(<AvisosDoBanco />)

    expect(await screen.findByText(/a autorização do banco venceu/i)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
