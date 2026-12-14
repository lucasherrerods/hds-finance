import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AtalhoDoIphone } from './AtalhoDoIphone'

vi.mock('./api', () => ({ listarTokens: vi.fn(), criarToken: vi.fn(), revogarToken: vi.fn() }))
const api = await import('./api')

afterEach(() => {
  vi.resetAllMocks()
  vi.unstubAllEnvs()
})

const token = { id: 1, nome: 'iPhone', criadoEm: '2026-10-05T15:00:00Z', usadoEm: null }

describe('AtalhoDoIphone', () => {
  it('cria um token e mostra ele uma vez só', async () => {
    vi.mocked(api.listarTokens).mockResolvedValue({ ok: true, tokens: [] })
    vi.mocked(api.criarToken).mockResolvedValue({ ok: true, token: { ...token, token: 'hds_exemplo' } })
    render(<AtalhoDoIphone />)

    fireEvent.change(await screen.findByLabelText(/nome do aparelho/i), { target: { value: 'iPhone' } })
    fireEvent.click(screen.getByRole('button', { name: /criar token/i }))

    expect(await screen.findByText('hds_exemplo')).toBeInTheDocument()
    expect(api.criarToken).toHaveBeenCalledWith('iPhone')
    expect(screen.getByText('iPhone')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /criar token/i })).not.toBeInTheDocument()
  })

  it('com um token criado, não oferece criar outro', async () => {
    vi.mocked(api.listarTokens).mockResolvedValue({ ok: true, tokens: [token] })
    render(<AtalhoDoIphone />)

    expect(await screen.findByText('iPhone')).toBeInTheDocument()
    expect(screen.getByText(/ainda não usado/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/nome do aparelho/i)).not.toBeInTheDocument()
  })

  it('revoga um token da lista', async () => {
    vi.mocked(api.listarTokens).mockResolvedValue({ ok: true, tokens: [token] })
    vi.mocked(api.revogarToken).mockResolvedValue({ ok: true })
    render(<AtalhoDoIphone />)

    fireEvent.click(await screen.findByRole('button', { name: /revogar iphone/i }))

    await vi.waitFor(() => expect(screen.queryByText('iPhone')).not.toBeInTheDocument())
    expect(api.revogarToken).toHaveBeenCalledWith(1)
    expect(screen.getByLabelText(/nome do aparelho/i)).toBeInTheDocument()
  })

  it('oferece o atalho pronto pelo link do iCloud, sem o widget', async () => {
    vi.stubEnv('VITE_LINK_DO_ATALHO', 'https://www.icloud.com/shortcuts/exemplo')
    vi.mocked(api.listarTokens).mockResolvedValue({ ok: true, tokens: [token] })
    render(<AtalhoDoIphone />)

    const link = await screen.findByRole('link', { name: /adicionar o atalho/i })
    expect(link).toHaveAttribute('href', 'https://www.icloud.com/shortcuts/exemplo')
    expect(screen.getByRole('button', { name: /copiar endereço/i })).toBeInTheDocument()
    expect(screen.getByText(/automação/i)).toBeInTheDocument()
    expect(screen.queryByText(/widget/i)).not.toBeInTheDocument()
  })

  it('sem o link configurado, não mostra o passo a passo', async () => {
    vi.stubEnv('VITE_LINK_DO_ATALHO', '')
    vi.mocked(api.listarTokens).mockResolvedValue({ ok: true, tokens: [token] })
    render(<AtalhoDoIphone />)

    expect(await screen.findByText('iPhone')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /adicionar o atalho/i })).not.toBeInTheDocument()
  })
})
