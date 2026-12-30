import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EnvioDeExtrato } from './EnvioDeExtrato'

vi.mock('./api', () => ({ enviarExtrato: vi.fn() }))
vi.mock('./arquivosSalvos', () => ({ PRAZO_EM_DIAS: 7, salvarArquivos: vi.fn(), lerArquivosSalvos: vi.fn(), esquecerArquivos: vi.fn() }))
const { enviarExtrato } = await import('./api')
const { salvarArquivos, lerArquivosSalvos, esquecerArquivos } = await import('./arquivosSalvos')

function escolherArquivo() {
  const campo = screen.getByLabelText(/extrato/i)
  fireEvent.change(campo, { target: { files: [new File(['x'], 'extrato.ofx')] } })
  fireEvent.click(screen.getByRole('button', { name: /ver resumo/i }))
}

describe('EnvioDeExtrato', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(lerArquivosSalvos).mockResolvedValue(null)
    vi.mocked(salvarArquivos).mockResolvedValue()
    vi.mocked(esquecerArquivos).mockResolvedValue()
  })

  it('entrega o resumo devolvido pela api', async () => {
    const resumo = { transacoesNovas: 1, duplicadas: 0, meses: [], painel: null, transacoes: [], categorias: [] }
    vi.mocked(enviarExtrato).mockResolvedValue({ ok: true, resumo })
    const aoResumir = vi.fn()
    render(<EnvioDeExtrato aoResumir={aoResumir} />)

    escolherArquivo()

    await vi.waitFor(() => expect(aoResumir).toHaveBeenCalledWith(resumo, [expect.any(File)]))
  })

  it('mostra o erro devolvido pela api', async () => {
    vi.mocked(enviarExtrato).mockResolvedValue({ ok: false, mensagem: 'Data da transação inválida. (linha 3)' })
    render(<EnvioDeExtrato aoResumir={vi.fn()} />)

    escolherArquivo()

    expect(await screen.findByRole('alert')).toHaveTextContent('Data da transação inválida. (linha 3)')
  })

  it('sem arquivo, dá para testar com dados fictícios', async () => {
    const resumo = { transacoesNovas: 1, duplicadas: 0, meses: [], painel: null, transacoes: [], categorias: [] }
    vi.mocked(enviarExtrato).mockResolvedValue({ ok: true, resumo })
    const aoResumir = vi.fn()
    render(<EnvioDeExtrato aoResumir={aoResumir} />)

    fireEvent.click(screen.getByRole('button', { name: /dados fictícios/i }))

    await vi.waitFor(() => expect(aoResumir).toHaveBeenCalledWith(resumo, [expect.objectContaining({ name: 'extrato-de-exemplo.csv' })]))
  })

  it('só libera o envio depois de escolher um arquivo', () => {
    render(<EnvioDeExtrato aoResumir={vi.fn()} />)

    expect(screen.getByRole('button', { name: /ver resumo/i })).toBeDisabled()
  })

  it('aceita o arquivo arrastado e mostra o nome dele', () => {
    render(<EnvioDeExtrato aoResumir={vi.fn()} />)

    fireEvent.drop(screen.getByTestId('area-do-arquivo'), {
      dataTransfer: { files: [new File(['x'], 'outubro.ofx')] },
    })

    expect(screen.getByText('outubro.ofx')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /ver resumo/i })).toBeEnabled()
  })

  it('envia vários arquivos de uma vez', async () => {
    const resumo = { transacoesNovas: 2, duplicadas: 0, meses: [], painel: null, transacoes: [], categorias: [] }
    vi.mocked(enviarExtrato).mockResolvedValue({ ok: true, resumo })
    const aoResumir = vi.fn()
    render(<EnvioDeExtrato aoResumir={aoResumir} />)
    const arquivos = [new File(['x'], 'inter.ofx'), new File(['y'], 'nubank.csv')]

    fireEvent.drop(screen.getByTestId('area-do-arquivo'), { dataTransfer: { files: arquivos } })
    expect(screen.getByText('inter.ofx, nubank.csv')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /ver resumo/i }))

    await vi.waitFor(() => expect(aoResumir).toHaveBeenCalledWith(resumo, arquivos))
    expect(enviarExtrato).toHaveBeenCalledWith(arquivos)
  })

  it('mostra as etapas enquanto a api trabalha, sem falar em servidor acordando', async () => {
    vi.useFakeTimers()
    vi.mocked(enviarExtrato).mockReturnValue(new Promise(() => {}))
    render(<EnvioDeExtrato aoResumir={vi.fn()} />)

    escolherArquivo()
    await vi.advanceTimersByTimeAsync(0)
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent(/lendo o arquivo/i)
    await vi.advanceTimersByTimeAsync(5000)

    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent(/montando o resumo/i)
    expect(screen.queryByText(/acordando/i)).not.toBeInTheDocument()
    vi.useRealTimers()
  })

  it('guarda no navegador o extrato que deu certo, mas não o de exemplo', async () => {
    const resumo = { transacoesNovas: 1, duplicadas: 0, meses: [], painel: null, transacoes: [], categorias: [] }
    vi.mocked(enviarExtrato).mockResolvedValue({ ok: true, resumo })
    render(<EnvioDeExtrato aoResumir={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: /dados fictícios/i }))
    await vi.waitFor(() => expect(enviarExtrato).toHaveBeenCalled())
    expect(salvarArquivos).not.toHaveBeenCalled()

    escolherArquivo()
    await vi.waitFor(() => expect(salvarArquivos).toHaveBeenCalledWith([expect.objectContaining({ name: 'extrato.ofx' })]))
  })

  it('avisa que o arquivo fica só neste navegador', () => {
    render(<EnvioDeExtrato aoResumir={vi.fn()} />)

    expect(screen.getByText(/só neste navegador por 7 dias/i)).toBeInTheDocument()
  })

  it('importa de novo o arquivo guardado, ou esquece ele', async () => {
    const guardado = new File(['x'], 'novembro.csv')
    vi.mocked(lerArquivosSalvos).mockResolvedValue({ arquivos: [guardado], ate: new Date('2026-12-07T10:00:00') })
    const resumo = { transacoesNovas: 1, duplicadas: 0, meses: [], painel: null, transacoes: [], categorias: [] }
    vi.mocked(enviarExtrato).mockResolvedValue({ ok: true, resumo })
    const aoResumir = vi.fn()
    render(<EnvioDeExtrato aoResumir={aoResumir} />)

    expect(await screen.findByText('novembro.csv')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /importar de novo/i }))
    await vi.waitFor(() => expect(aoResumir).toHaveBeenCalledWith(resumo, [guardado]))

    fireEvent.click(screen.getByRole('button', { name: 'Apagar o arquivo guardado' }))
    await vi.waitFor(() => expect(esquecerArquivos).toHaveBeenCalled())
    await vi.waitFor(() => expect(screen.queryByRole('button', { name: /importar de novo/i })).not.toBeInTheDocument())
  })

  it('no erro, dá para tentar de novo', async () => {
    vi.mocked(enviarExtrato).mockResolvedValueOnce({ ok: false, mensagem: 'Sem conexão.' })
    render(<EnvioDeExtrato aoResumir={vi.fn()} />)

    escolherArquivo()
    fireEvent.click(await screen.findByRole('button', { name: /tentar de novo/i }))

    await vi.waitFor(() => expect(enviarExtrato).toHaveBeenCalledTimes(2))
  })
})
