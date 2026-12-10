import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdicionarExtrato } from './AdicionarExtrato'

vi.mock('./api', () => ({ adicionarExtrato: vi.fn(), adicionarFatura: vi.fn(), registrarFaturaAberta: vi.fn(), apagarTransacao: vi.fn() }))
vi.mock('./lerImagem', () => ({ lerImagens: vi.fn() }))
const api = await import('./api')
const { lerImagens } = await import('./lerImagem')

afterEach(() => vi.resetAllMocks())

const print = new File(['x'], 'IMG_1.PNG', { type: 'image/png' })
const escolher = (files: File[]) => fireEvent.change(screen.getByLabelText(/incluir extrato/i), { target: { files } })
// 15 de janeiro de 2025 foi uma quarta: o dia da semana fixa o ano em qualquer data que o teste rode até 2028.
const texto = 'Quarta, 15 de jan\nOutros\n-R$ 10,50\nLOJA MODELO\nSAO\nPAULO BRA\nParcela 1 de 3\nCompras\n-R$ 4720\nMERCADO EXEMPLO'
const marca = (nome: string) => screen.getByRole('checkbox', { name: nome, hidden: true })
const botao = (nome: RegExp) => screen.getByRole('button', { name: nome, hidden: true })

describe('prints da fatura aberta', () => {
  it('mostra as compras para conferir e só guarda o que a pessoa confirmou', async () => {
    vi.mocked(lerImagens).mockResolvedValue([texto])
    vi.mocked(api.registrarFaturaAberta).mockResolvedValue({ ok: true, transacoesNovas: 2, duplicadas: 0 })
    const aoImportar = vi.fn()
    render(<AdicionarExtrato aoImportar={aoImportar} />)

    escolher([print])

    expect(await screen.findByText('LOJA MODELO')).toBeInTheDocument()
    expect(api.registrarFaturaAberta).not.toHaveBeenCalled()
    expect(botao(/guardar 2 compras/i)).toBeDisabled()

    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '47,20' } })
    fireEvent.click(botao(/guardar 2 compras/i))

    await waitFor(() => expect(aoImportar).toHaveBeenCalledWith('2 compras novas da fatura aberta, 0 já existiam.'))
    expect(api.registrarFaturaAberta).toHaveBeenCalledWith([
      { data: '2025-01-15', descricao: 'LOJA MODELO Parcela 1 de 3', valor: -10.5 },
      { data: '2025-01-15', descricao: 'MERCADO EXEMPLO', valor: -47.2 },
    ])
    expect(api.adicionarExtrato).not.toHaveBeenCalled()
  })

  it('a compra desmarcada não vai', async () => {
    vi.mocked(lerImagens).mockResolvedValue([texto])
    vi.mocked(api.registrarFaturaAberta).mockResolvedValue({ ok: false, mensagem: 'Sem servidor.' })
    render(<AdicionarExtrato aoImportar={vi.fn()} />)

    escolher([print])
    await screen.findByText('LOJA MODELO')
    fireEvent.click(marca('Incluir MERCADO EXEMPLO'))
    fireEvent.click(botao(/guardar 1 compra/i))

    expect(await screen.findByText('Sem servidor.')).toBeInTheDocument()
    expect(vi.mocked(api.registrarFaturaAberta).mock.calls[0][0]).toHaveLength(1)
  })

  it('explica quando não acha compra ou não consegue ler', async () => {
    vi.mocked(lerImagens).mockResolvedValueOnce(['uma foto']).mockRejectedValueOnce(new Error('x'))
    const { unmount } = render(<AdicionarExtrato aoImportar={vi.fn()} />)
    escolher([print])
    expect(await screen.findByText(/não encontramos compras/i)).toBeInTheDocument()
    unmount()

    render(<AdicionarExtrato aoImportar={vi.fn()} />)
    escolher([print])
    expect(await screen.findByText(/não foi possível ler os prints/i)).toBeInTheDocument()
  })

  it('oferece apagar o que a fatura fechada não confirmou', async () => {
    const sobra = { data: '2026-11-25', descricao: 'LOJA MODELO', valor: -34.9 }
    vi.mocked(api.adicionarFatura).mockResolvedValue({ ok: true, transacoesNovas: 5, duplicadas: 0, sobras: [sobra] })
    vi.mocked(api.apagarTransacao).mockResolvedValue({ ok: true, apagadas: 1 })
    const aoImportar = vi.fn()
    render(<AdicionarExtrato aoImportar={aoImportar} />)

    escolher([new File(['x'], 'nov.pdf')])
    expect(await screen.findByText('LOJA MODELO')).toBeInTheDocument()
    expect(api.apagarTransacao).not.toHaveBeenCalled()
    fireEvent.click(botao(/apagar marcadas/i))

    await waitFor(() => expect(aoImportar).toHaveBeenLastCalledWith('1 compra do print saiu do histórico.'))
    expect(api.apagarTransacao).toHaveBeenCalledWith(sobra)
  })
})
