import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { escolherNoSeletor } from '../../testes.seletor'
import { SugestoesDeCategoria } from './SugestoesDeCategoria'

vi.mock('./api', () => ({ buscarSugestoes: vi.fn(), buscarMesesSemCategoria: vi.fn(), corrigirCategoria: vi.fn(), buscarPreferenciasDaIa: vi.fn(), definirPreferenciasDaIa: vi.fn() }))
const api = await import('./api')

const grupos = [
  { nome: 'Lazer', categorias: ['Cinema e eventos', 'Jogos'] },
  { nome: 'Compras', categorias: ['Lojas'] },
]

beforeEach(() => {
  vi.mocked(api.buscarSugestoes).mockResolvedValue({
    ok: true,
    iaRespondeu: true,
    sugestoes: [{ descricao: 'Pagamento XPTO', categoria: 'Jogos', quantidade: 2, valor: 30 }],
  })
  vi.mocked(api.buscarMesesSemCategoria).mockResolvedValue({
    ok: true,
    meses: [
      { ano: 2026, mes: 11, quantidade: 2 },
      { ano: 2026, mes: 10, quantidade: 1 },
    ],
  })
  vi.mocked(api.corrigirCategoria).mockResolvedValue({ ok: true })
  vi.mocked(api.buscarPreferenciasDaIa).mockResolvedValue({ ok: true, sugerirAoImportar: false, explicarAporte: false })
  vi.mocked(api.definirPreferenciasDaIa).mockResolvedValue({ ok: true })
})

const escolher = async (nome: RegExp) => fireEvent.click(await screen.findByRole('button', { name: nome }))

afterEach(() => vi.resetAllMocks())

const abrir = (aoAceitar = vi.fn(), direto = false) =>
  render(
    <SugestoesDeCategoria
      categorias={['Cinema e eventos', 'Jogos', 'Lojas', 'Sem categoria']}
      grupos={grupos}
      aoAceitar={aoAceitar}
      aoFechar={vi.fn()}
      direto={direto}
    />,
  )

describe('SugestoesDeCategoria', () => {
  it('antes de chamar a IA, mostra os meses com gasto sem categoria', async () => {
    abrir()

    expect(await screen.findByRole('button', { name: /todos os meses.*3/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /novembro de 2026.*2/i })).toBeInTheDocument()
    expect(api.buscarSugestoes).not.toHaveBeenCalled()
    // A chave lê a preferência depois de aparecer: sem esperar, o fim do teste limparia o fake antes.
    await vi.waitFor(() => expect(api.buscarPreferenciasDaIa).toHaveBeenCalled())
  })

  it('com um mês escolhido, a IA recebe só ele, e dá para voltar e trocar', async () => {
    abrir()

    await escolher(/novembro de 2026/i)
    expect(await screen.findByRole('button', { name: 'Aplicar para Pagamento XPTO' })).toBeInTheDocument()
    expect(api.buscarSugestoes).toHaveBeenCalledWith('2026-11')

    fireEvent.click(screen.getByRole('button', { name: /trocar o mês/i }))
    expect(await screen.findByRole('button', { name: /todos os meses/i })).toBeInTheDocument()
  })

  it('sem gasto sem categoria, nem pergunta o mês', async () => {
    vi.mocked(api.buscarMesesSemCategoria).mockResolvedValue({ ok: true, meses: [] })
    abrir()

    expect(await screen.findByText(/tudo categorizado/i)).toBeInTheDocument()
  })

  it('aplica a categoria sugerida', async () => {
    const aoAceitar = vi.fn()
    abrir(aoAceitar)
    await escolher(/todos os meses/i)

    fireEvent.click(await screen.findByRole('button', { name: 'Aplicar para Pagamento XPTO' }))

    await vi.waitFor(() => expect(aoAceitar).toHaveBeenCalled())
    expect(api.corrigirCategoria).toHaveBeenCalledWith('Pagamento XPTO', 'Jogos')
  })

  it('troca a sugestão antes de aplicar', async () => {
    abrir()
    await escolher(/todos os meses/i)

    await screen.findByRole('combobox', { name: 'Categoria para Pagamento XPTO' })
    escolherNoSeletor('Categoria para Pagamento XPTO', 'Lojas')
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar para Pagamento XPTO' }))

    await vi.waitFor(() => expect(api.corrigirCategoria).toHaveBeenCalledWith('Pagamento XPTO', 'Lojas'))
  })

  it('o que a IA não soube aparece para escolher à mão', async () => {
    vi.mocked(api.buscarSugestoes).mockResolvedValue({
      ok: true,
      iaRespondeu: true,
      sugestoes: [{ descricao: 'Pagamento XPTO', categoria: null, quantidade: 1, valor: 30 }],
    })
    abrir()
    await escolher(/todos os meses/i)

    const aplicar = await screen.findByRole('button', { name: 'Aplicar para Pagamento XPTO' })
    expect(aplicar).toBeDisabled()
    escolherNoSeletor('Categoria para Pagamento XPTO', 'Lojas')
    fireEvent.click(aplicar)

    await vi.waitFor(() => expect(api.corrigirCategoria).toHaveBeenCalledWith('Pagamento XPTO', 'Lojas'))
  })

  it('quando a IA não responde, avisa, mostra os gastos e tenta de novo no mesmo mês', async () => {
    vi.mocked(api.buscarSugestoes).mockResolvedValue({
      ok: true,
      iaRespondeu: false,
      sugestoes: [{ descricao: 'Pagamento XPTO', categoria: null, quantidade: 1, valor: 30 }],
    })
    abrir()
    await escolher(/novembro de 2026/i)

    expect(await screen.findByRole('alert')).toHaveTextContent(/IA não respondeu/)
    expect(screen.getByText('Pagamento XPTO')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    await vi.waitFor(() => expect(vi.mocked(api.buscarSugestoes).mock.calls).toEqual([['2026-11'], ['2026-11']]))
  })

  it('depois de importar, abre direto nas sugestões e aceita todas de uma vez, menos as em branco', async () => {
    vi.mocked(api.buscarSugestoes).mockResolvedValue({
      ok: true,
      iaRespondeu: true,
      sugestoes: [
        { descricao: 'Loja A', categoria: 'Lojas', quantidade: 1, valor: 30 },
        { descricao: 'Loja B', categoria: 'Jogos', quantidade: 1, valor: 20 },
        { descricao: 'Pix enviado Fulano', categoria: null, quantidade: 1, valor: 10 },
      ],
    })
    const aoAceitar = vi.fn()
    abrir(aoAceitar, true)

    fireEvent.click(await screen.findByRole('button', { name: 'Aceitar todas (2)' }))

    await vi.waitFor(() => expect(aoAceitar).toHaveBeenCalledTimes(1))
    expect(vi.mocked(api.corrigirCategoria).mock.calls).toEqual([['Loja A', 'Lojas'], ['Loja B', 'Jogos']])
    expect(screen.queryByText('Loja A')).not.toBeInTheDocument()
    expect(screen.getByText('Pix enviado Fulano')).toBeInTheDocument()
    expect(api.buscarMesesSemCategoria).not.toHaveBeenCalled()
  })

  it('a chave de sugerir ao importar começa desligada e volta atrás se o servidor recusar', async () => {
    vi.mocked(api.definirPreferenciasDaIa).mockResolvedValue({ ok: false, mensagem: 'Sem conexão.' })
    abrir()
    const chave = await screen.findByRole('switch', { name: 'Sugerir categorias ao importar' })
    await vi.waitFor(() => expect(chave).toBeEnabled())
    expect(chave).not.toBeChecked()

    fireEvent.click(chave)

    expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão.')
    expect(chave).not.toBeChecked()
  })

  it('sem sugestões, avisa', async () => {
    vi.mocked(api.buscarSugestoes).mockResolvedValue({ ok: true, iaRespondeu: true, sugestoes: [] })
    abrir()
    await escolher(/todos os meses/i)

    expect(await screen.findByText(/Nenhum gasto para categorizar/)).toBeInTheDocument()
    expect(api.buscarSugestoes).toHaveBeenCalledWith(undefined)
  })
})
