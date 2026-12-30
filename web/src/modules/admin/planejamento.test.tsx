import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LimiteDoCartao } from './LimiteDoCartao'
import { OrcamentoDoMes } from './OrcamentoDoMes'
import { ProjecaoDoMes } from './ProjecaoDoMes'
import { RecorrentesDoMes } from './RecorrentesDoMes'

vi.mock('./api', () => ({ definirOrcamento: vi.fn(), definirRecorrente: vi.fn(), removerRecorrente: vi.fn() }))
const api = await import('./api')

beforeEach(() => {
  vi.mocked(api.definirOrcamento).mockResolvedValue({ ok: true })
  vi.mocked(api.definirRecorrente).mockResolvedValue({ ok: true })
  vi.mocked(api.removerRecorrente).mockResolvedValue({ ok: true })
})
afterEach(() => vi.resetAllMocks())

describe('OrcamentoDoMes', () => {
  const orcamento = [
    { grupo: 'Alimentação', limite: 500, gasto: 530, percentual: 106, situacao: 'Estourou' as const },
    { grupo: 'Transporte', limite: 200, gasto: 170, percentual: 85, situacao: 'Atencao' as const },
  ]

  it('mostra o gasto contra o limite e a situação escrita, não só pela cor', () => {
    render(<OrcamentoDoMes orcamento={orcamento} grupos={['Alimentação', 'Transporte', 'Lazer']} aoSalvar={vi.fn()} />)

    const alimentacao = screen.getByRole('group', { name: 'Alimentação' })
    expect(alimentacao).toHaveTextContent('R$ 530,00 de R$ 500,00')
    expect(alimentacao).toHaveTextContent('Estourou')
    expect(screen.getByRole('group', { name: 'Transporte' })).toHaveTextContent('Atenção')
  })

  it('edita os limites e salva só o que mudou', async () => {
    const aoSalvar = vi.fn()
    render(<OrcamentoDoMes orcamento={orcamento} grupos={['Alimentação', 'Transporte', 'Lazer']} aoSalvar={aoSalvar} />)

    fireEvent.click(screen.getByRole('button', { name: /editar limites/i }))
    const dialogo = screen.getByRole('dialog', { name: /limites por grupo/i })
    fireEvent.change(within(dialogo).getByLabelText('Limite de Lazer'), { target: { value: '150' } })
    fireEvent.change(within(dialogo).getByLabelText('Limite de Transporte'), { target: { value: '' } })
    fireEvent.click(within(dialogo).getByRole('button', { name: /salvar/i }))

    await vi.waitFor(() => expect(aoSalvar).toHaveBeenCalled())
    expect(api.definirOrcamento).toHaveBeenCalledWith('Transporte', null)
    expect(api.definirOrcamento).toHaveBeenCalledWith('Lazer', 150)
    expect(api.definirOrcamento).not.toHaveBeenCalledWith('Alimentação', expect.anything())
  })

  it('sem limites, convida a definir', () => {
    render(<OrcamentoDoMes orcamento={[]} grupos={['Lazer']} aoSalvar={vi.fn()} />)

    expect(screen.getByRole('button', { name: /definir limites/i })).toBeInTheDocument()
  })
})

it('o arco do orçamento mostra a soma que veio da api', () => {
  const total = { grupo: 'Total', limite: 700, gasto: 350, percentual: 50, situacao: 'Tranquilo' as const }
  render(<OrcamentoDoMes orcamento={[{ ...total, grupo: 'Lazer' }]} total={total} grupos={['Lazer']} aoSalvar={vi.fn()} />)

  expect(screen.getByRole('group', { name: /^50% do limite do mês/ })).toHaveTextContent('R$ 350,00')
})

describe('LimiteDoCartao', () => {
  it('sem limite, convida a definir e salva com ponto de milhar', async () => {
    const aoSalvar = vi.fn()
    render(<LimiteDoCartao mes="dezembro de 2026" aoSalvar={aoSalvar} />)

    fireEvent.click(screen.getByRole('button', { name: 'Definir limite' }))
    fireEvent.change(screen.getByLabelText('Limite de Cartão'), { target: { value: 'dois mil' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Confira o limite de Cartão.')
    expect(api.definirOrcamento).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Limite de Cartão'), { target: { value: '2.000,00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))
    await vi.waitFor(() => expect(aoSalvar).toHaveBeenCalled())
    expect(api.definirOrcamento).toHaveBeenCalledWith('Cartão', 2000)
  })

  it('com limite, mostra quanto já foi e a situação escrita', () => {
    render(
      <LimiteDoCartao limite={{ grupo: 'Cartão', limite: 1000, gasto: 850, percentual: 85, situacao: 'Atencao' }} mes="dezembro de 2026" aoSalvar={vi.fn()} />,
    )

    expect(screen.getByRole('region', { name: 'Limite do cartão' })).toHaveTextContent(/R\$ 850,00.*de R\$ 1\.000,00.*85% do seu limite.*Atenção/)
  })
})

describe('RecorrentesDoMes', () => {
  it('soma o fixo do mês e diz o que já saiu, o que falta e o que ficou mais caro', () => {
    render(
      <RecorrentesDoMes
        recorrentes={[
          { descricao: 'EBN SPOTIFY', categoria: 'Streaming de música', grupo: 'Serviços digitais', valor: 12.9, dia: 9, situacao: 'Paga', valorNoMes: 12.9 },
          { descricao: 'Pix enviado Fabio', categoria: 'Moradia', grupo: 'Moradia', valor: 125, dia: 8, situacao: 'MaisCara', valorNoMes: 152.5 },
          { descricao: 'Pix enviado Jaqueline', categoria: 'Academia', grupo: 'Saúde', valor: 70, dia: 20, situacao: 'Pendente', valorNoMes: null },
        ]}
        aoMudar={vi.fn()}
      />,
    )

    expect(screen.getByRole('region', { name: 'Recorrentes' })).toHaveTextContent('R$ 207,90 fixos por mês')
    expect(screen.getByRole('listitem', { name: 'EBN SPOTIFY' })).toHaveTextContent('Paga')
    expect(screen.getByRole('listitem', { name: 'Pix enviado Fabio' })).toHaveTextContent('+R$ 27,50')
    expect(screen.getByRole('listitem', { name: 'Pix enviado Jaqueline' })).toHaveTextContent('Dia 20')
  })

  const sugerido = { descricao: 'EBN SPOTIFY', categoria: 'Streaming de música', grupo: 'Serviços digitais', valor: 12.9, dia: 9, situacao: 'Pendente' as const, valorNoMes: null, sugerido: true }

  it('a sugestão pode ser confirmada ou dispensada', async () => {
    const aoMudar = vi.fn()
    render(<RecorrentesDoMes recorrentes={[sugerido]} aoMudar={aoMudar} />)

    expect(screen.getByRole('listitem', { name: 'EBN SPOTIFY' })).toHaveTextContent('Sugerido')
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar EBN SPOTIFY' }))
    await vi.waitFor(() => expect(aoMudar).toHaveBeenCalledWith('"EBN SPOTIFY" confirmado como recorrente.'))
    expect(api.definirRecorrente).toHaveBeenCalledWith({ descricao: 'EBN SPOTIFY' })

    fireEvent.click(screen.getByRole('button', { name: 'Não é recorrente: EBN SPOTIFY' }))
    await vi.waitFor(() => expect(api.definirRecorrente).toHaveBeenCalledWith({ descricao: 'EBN SPOTIFY', ignorada: true }))
  })

  it('adiciona um recorrente com valor e dia, e confere os campos antes', async () => {
    const aoMudar = vi.fn()
    render(<RecorrentesDoMes recorrentes={[]} aoMudar={aoMudar} />)

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }))
    const dialogo = screen.getByRole('dialog', { name: 'Adicionar recorrente' })
    fireEvent.change(within(dialogo).getByLabelText(/nome/i), { target: { value: 'Aluguel' } })
    fireEvent.change(within(dialogo).getByLabelText(/valor/i), { target: { value: '1.500,00' } })
    fireEvent.change(within(dialogo).getByLabelText(/dia/i), { target: { value: '40' } })
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar' }))
    expect(await within(dialogo).findByRole('alert')).toHaveTextContent(/dia de 1 a 31/)

    fireEvent.change(within(dialogo).getByLabelText(/dia/i), { target: { value: '5' } })
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar' }))
    await vi.waitFor(() => expect(aoMudar).toHaveBeenCalled())
    expect(api.definirRecorrente).toHaveBeenCalledWith({ descricao: 'Aluguel', valor: 1500, dia: 5 })
  })

  it('o confirmado se edita e pode voltar a ser só sugestão', async () => {
    render(<RecorrentesDoMes recorrentes={[{ ...sugerido, sugerido: false }]} aoMudar={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Editar EBN SPOTIFY' }))
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Editar recorrente' })).getByRole('button', { name: /apagar/i }))

    await vi.waitFor(() => expect(api.removerRecorrente).toHaveBeenCalledWith('EBN SPOTIFY'))
  })
})

describe('ProjecaoDoMes', () => {
  const projecao = {
    ano: 2026,
    mes: 12,
    diasPassados: 8,
    diasNoMes: 31,
    gastoAteAgora: 1131.6,
    gastoProjetado: 3092.69,
    recorrentesPendentes: 103.21,
    gastoDosProximosDias: 1857.88,
    entradasPrevistas: 4703.06,
    investidoNoMes: 2501.75,
    sobraProjetada: 1610.37,
    livre: 966.5,
    livrePorDia: 42.02,
    saldoProjetado: -891.38,
  }

  const linha = (nome: string) => screen.getByRole('group', { name: nome })

  it('mostra a conta inteira, da renda até o que deve faltar', () => {
    render(<ProjecaoDoMes projecao={projecao} />)

    expect(linha('Renda do mês')).toHaveTextContent('+ R$ 4.703,06')
    expect(linha('Investido')).toHaveTextContent('− R$ 2.501,75')
    expect(linha('Já gasto')).toHaveTextContent('− R$ 1.131,60')
    expect(linha('Contas que ainda vão chegar')).toHaveTextContent('− R$ 103,21')
    expect(linha('Resto do mês')).toHaveTextContent('− R$ 1.857,88')
    expect(linha('Deve faltar')).toHaveTextContent('R$ 891,38')
    expect(screen.getByRole('region')).toHaveTextContent('Para não faltar, gaste até R$ 42,02 por dia nos 23 dias que faltam.')
  })

  it('diz quanto sobra, sem linhas zeradas e com o resgate entrando', () => {
    render(<ProjecaoDoMes projecao={{ ...projecao, saldoProjetado: 300, recorrentesPendentes: 0, investidoNoMes: -200 }} />)

    expect(linha('Deve sobrar')).toHaveTextContent('R$ 300,00')
    expect(linha('Resgatado dos investimentos')).toHaveTextContent('+ R$ 200,00')
    expect(screen.queryByRole('group', { name: 'Contas que ainda vão chegar' })).not.toBeInTheDocument()
    expect(screen.queryByText(/para não faltar/i)).not.toBeInTheDocument()
  })
})
