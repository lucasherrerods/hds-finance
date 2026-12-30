import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdicionarExtrato } from './AdicionarExtrato'
import { EnviarFechamento } from './EnviarFechamento'

vi.mock('./api', () => ({ adicionarExtrato: vi.fn(), adicionarFatura: vi.fn(), adicionarPosicao: vi.fn(), enviarFechamento: vi.fn() }))
const api = await import('./api')

afterEach(() => vi.resetAllMocks())

describe('AdicionarExtrato', () => {
  it('importa o arquivo escolhido e conta o que aconteceu', async () => {
    vi.mocked(api.adicionarExtrato).mockResolvedValue({
      ok: true,
      transacoesNovas: 3,
      duplicadas: 1,
      fechamento: 'Fechamento de 2026-10 enviado por e-mail.',
    })
    const aoImportar = vi.fn()
    render(<AdicionarExtrato aoImportar={aoImportar} />)

    fireEvent.change(screen.getByLabelText(/incluir extrato/i), { target: { files: [new File(['x'], 'outubro.ofx')] } })

    await vi.waitFor(() =>
      expect(aoImportar).toHaveBeenCalledWith('3 transações novas, 1 já existia. Fechamento de 2026-10 enviado por e-mail.'),
    )
  })

  it('mostra o erro do arquivo', async () => {
    vi.mocked(api.adicionarExtrato).mockResolvedValue({ ok: false, mensagem: 'Data inválida. (linha 4)' })
    render(<AdicionarExtrato aoImportar={vi.fn()} />)

    fireEvent.change(screen.getByLabelText(/incluir extrato/i), { target: { files: [new File(['x'], 'a.csv')] } })

    expect(await screen.findByRole('alert')).toHaveTextContent('Data inválida. (linha 4)')
  })

  it('cobre a tela enquanto inclui e libera no fim', async () => {
    let responder = (_: Awaited<ReturnType<typeof api.adicionarExtrato>>) => {}
    vi.mocked(api.adicionarExtrato).mockReturnValue(new Promise((r) => (responder = r)))
    render(<AdicionarExtrato aoImportar={vi.fn()} />)

    fireEvent.change(screen.getByLabelText(/incluir extrato/i), { target: { files: [new File(['x'], 'a.ofx')] } })
    expect(await screen.findByRole('status')).toHaveTextContent('Incluindo o arquivo…')

    responder({ ok: true, transacoesNovas: 1, duplicadas: 0, fechamento: '' })
    await vi.waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
  })
})

describe('AdicionarExtrato em lote', () => {
  const extrato = { ok: true as const, transacoesNovas: 3, duplicadas: 0, fechamento: 'Fechado.' }
  const fatura = { ok: true as const, transacoesNovas: 5, duplicadas: 0 }
  const pdf = new File(['x'], 'nov.pdf')

  const escolher = (files: File[]) => fireEvent.change(screen.getByLabelText(/incluir extrato/i), { target: { files } })

  it('manda as faturas antes e só o último extrato fecha o mês', async () => {
    vi.mocked(api.adicionarExtrato).mockResolvedValue(extrato)
    vi.mocked(api.adicionarFatura).mockResolvedValue(fatura)
    const aoImportar = vi.fn()
    render(<AdicionarExtrato aoImportar={aoImportar} />)
    const [a, b] = [new File(['x'], 'a.ofx'), new File(['x'], 'b.ofx')]

    escolher([a, pdf, b])

    await vi.waitFor(() =>
      expect(aoImportar).toHaveBeenCalledWith(
        'nov.pdf: 5 transações novas, 0 já existiam. a.ofx: 3 transações novas, 0 já existiam. b.ofx: 3 transações novas, 0 já existiam. Fechado.',
      ),
    )
    expect(api.adicionarExtrato).toHaveBeenNthCalledWith(1, a, false)
    expect(api.adicionarExtrato).toHaveBeenNthCalledWith(2, b, true)
    expect(vi.mocked(api.adicionarFatura).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(api.adicionarExtrato).mock.invocationCallOrder[0])
  })

  it('manda o Excel da B3 como posição e diz o que ficou de fora', async () => {
    vi.mocked(api.adicionarPosicao).mockResolvedValue({ ok: true, data: '2026-12-29', ativos: 4, semValor: 1, abasNaoLidas: ['Novidade'] })
    const aoImportar = vi.fn()
    render(<AdicionarExtrato aoImportar={aoImportar} />)

    escolher([new File(['x'], 'posicao-2026-12-29.xlsx')])

    await vi.waitFor(() =>
      expect(aoImportar).toHaveBeenCalledWith(
        'Posição da B3 de 29/12/2026 com 4 ativos. 1 sem valor no arquivo ficou de fora. Não li: Novidade.',
      ),
    )
    expect(api.adicionarExtrato).not.toHaveBeenCalled()
  })

  it('diz o período das negociações da B3', async () => {
    vi.mocked(api.adicionarPosicao).mockResolvedValue({ ok: true, negociacoes: 12, de: '2025-03-10', ate: '2026-12-01' })
    const aoImportar = vi.fn()
    render(<AdicionarExtrato aoImportar={aoImportar} />)

    escolher([new File(['x'], 'negociacao.xlsx')])

    await vi.waitFor(() => expect(aoImportar).toHaveBeenCalledWith('12 negociações da B3, de 10/03/2025 a 01/12/2026.'))
  })

  it('pede a senha uma vez, tenta de novo e não a deixa na tela', async () => {
    vi.mocked(api.adicionarFatura)
      .mockResolvedValueOnce({ ok: false, mensagem: 'Tem senha.', pedeSenha: true })
      .mockResolvedValueOnce({ ok: false, mensagem: 'Tem senha.', pedeSenha: true })
      .mockResolvedValue(fatura)
    const aoImportar = vi.fn()
    render(<AdicionarExtrato aoImportar={aoImportar} />)

    escolher([pdf])
    fireEvent.change(await screen.findByLabelText(/senha de 1 fatura/i), { target: { value: 'errada' } })
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('A senha não abriu 1 fatura.')
    expect(screen.getByLabelText(/senha de 1 fatura/i)).toHaveValue('')
    fireEvent.change(screen.getByLabelText(/senha de 1 fatura/i), { target: { value: 'certa' } })
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }))

    await vi.waitFor(() => expect(aoImportar).toHaveBeenCalledWith('5 transações novas, 0 já existiam.'))
    expect(api.adicionarFatura).toHaveBeenLastCalledWith(pdf, 'certa')
    expect(screen.queryByLabelText(/senha/i)).not.toBeInTheDocument()
  })

  it('reconhece a fatura do Nubank pelo cabeçalho e deixa o extrato dele antes do Inter', async () => {
    vi.mocked(api.adicionarExtrato).mockResolvedValue(extrato)
    vi.mocked(api.adicionarFatura).mockResolvedValue(fatura)
    const aoImportar = vi.fn()
    render(<AdicionarExtrato aoImportar={aoImportar} />)
    const inter = new File(['x'], 'inter.ofx')
    const conta = new File(['Data,Valor,Identificador,Descrição'], 'NU_1_AGO.csv')
    const cartao = new File(['date,title,amount'], 'Nubank_2024-06-22.csv')

    escolher([inter, conta, cartao])

    await vi.waitFor(() => expect(aoImportar).toHaveBeenCalled())
    expect(api.adicionarFatura).toHaveBeenCalledWith(cartao, '')
    expect(vi.mocked(api.adicionarExtrato).mock.calls).toEqual([[conta, false], [inter, true]])
  })

  it('manda como extrato o pdf que a api diz ser extrato, e ele não fecha o mês', async () => {
    vi.mocked(api.adicionarExtrato).mockResolvedValue(extrato)
    vi.mocked(api.adicionarFatura).mockResolvedValue({ ok: false, mensagem: 'É extrato.', pedeSenha: false, ehExtrato: true })
    const aoImportar = vi.fn()
    render(<AdicionarExtrato aoImportar={aoImportar} />)
    const inter = new File(['x'], 'inter.ofx')
    const itau = new File(['%PDF'], 'extrato.pdf')

    escolher([inter, itau])

    await vi.waitFor(() => expect(aoImportar).toHaveBeenCalled())
    expect(vi.mocked(api.adicionarExtrato).mock.calls).toEqual([[itau, false], [inter, true]])
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('reconhece pelo cabeçalho o csv do Banco do Brasil e do Santander e deixa os dois antes do Inter', async () => {
    vi.mocked(api.adicionarExtrato).mockResolvedValue(extrato)
    const aoImportar = vi.fn()
    render(<AdicionarExtrato aoImportar={aoImportar} />)
    const inter = new File(['Extrato Conta Corrente\nData Lançamento;Histórico;Descrição;Valor;Saldo'], 'inter.csv')
    const bb = new File(['"Data","Lançamento","Detalhes","Nº documento","Valor","Tipo Lançamento"'], 'extrato.csv')
    const santander = new File(['Extrato de conta corrente\nLançamentos:\nData;Descrição;Valor;Saldo'], 'conta.csv')

    escolher([inter, bb, santander])

    await vi.waitFor(() => expect(aoImportar).toHaveBeenCalled())
    expect(vi.mocked(api.adicionarExtrato).mock.calls).toEqual([[bb, false], [santander, false], [inter, true]])
  })

  it('um arquivo com erro não impede os outros', async () => {
    vi.mocked(api.adicionarFatura).mockResolvedValue({ ok: false, mensagem: 'Não fecha.', pedeSenha: false })
    vi.mocked(api.adicionarExtrato).mockResolvedValue(extrato)
    const aoImportar = vi.fn()
    render(<AdicionarExtrato aoImportar={aoImportar} />)

    escolher([pdf, new File(['x'], 'a.ofx')])

    expect(await screen.findByRole('alert')).toHaveTextContent('nov.pdf: Não fecha.')
    expect(aoImportar).toHaveBeenCalledWith('a.ofx: 3 transações novas, 0 já existiam. Fechado.')
  })
})

describe('EnviarFechamento', () => {
  const mes = { ano: 2026, mes: 10 }

  it('envia o fechamento do mês para o e-mail do admin', async () => {
    vi.mocked(api.enviarFechamento).mockResolvedValue({ ok: true, mensagem: 'Fechamento de 2026-10 enviado por e-mail.' })
    render(<EnviarFechamento mes={mes} />)

    fireEvent.click(screen.getByRole('button', { name: /enviar fechamento/i }))

    expect(await screen.findByRole('status')).toHaveTextContent('Fechamento de 2026-10 enviado por e-mail.')
    expect(api.enviarFechamento).toHaveBeenCalledWith(mes, false)
  })

  it('quando o mês já foi enviado, oferece enviar de novo', async () => {
    vi.mocked(api.enviarFechamento)
      .mockResolvedValueOnce({ ok: false, mensagem: 'Já tinha sido enviado.', jaEnviado: true })
      .mockResolvedValueOnce({ ok: true, mensagem: 'Enviado.' })
    render(<EnviarFechamento mes={mes} />)

    fireEvent.click(screen.getByRole('button', { name: /enviar fechamento/i }))
    fireEvent.click(await screen.findByRole('button', { name: /enviar de novo/i }))

    expect(await screen.findByRole('status')).toHaveTextContent('Enviado.')
    expect(api.enviarFechamento).toHaveBeenLastCalledWith(mes, true)
  })
})
