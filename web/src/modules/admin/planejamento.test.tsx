import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

    expect(screen.getByText(/R\$ 207,90/)).toBeInTheDocument()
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
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Editar recorrente' })).getByRole('button', { name: /remover/i }))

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
    entradasPrevistas: 4703.06,
    investidoNoMes: 2501.75,
    sobraProjetada: 1610.37,
    livre: 966.5,
    livrePorDia: 42.02,
    saldoProjetado: -891.38,
  }

  it('destaca quanto ainda está livre até o fim do mês e quanto dá por dia', () => {
    render(<ProjecaoDoMes projecao={projecao} />)

    const secao = screen.getByRole('region', { name: /projeção do mês/i })
    expect(within(secao).getByRole('group', { name: 'Livre até o fim do mês' })).toHaveTextContent('R$ 966,50')
    expect(secao).toHaveTextContent(/R\$ 42,02 por dia nos 23 dias que faltam/)
  })

  it('avisa quando o ritmo de costume passa do livre', () => {
    render(<ProjecaoDoMes projecao={projecao} />)

    expect(screen.getByRole('region', { name: /projeção do mês/i })).toHaveTextContent(
      /no seu ritmo de costume, você gasta R\$ 3\.092,69 no mês e passa R\$ 891,38 do livre/i,
    )
  })

  it('diz quanto sobra quando o ritmo cabe no livre', () => {
    render(<ProjecaoDoMes projecao={{ ...projecao, saldoProjetado: 300 }} />)

    expect(screen.getByRole('region', { name: /projeção do mês/i })).toHaveTextContent(/no seu ritmo de costume, sobram R\$ 300,00/i)
  })

  it('mostra só o gasto até agora e o resultado previsto, sem os cartões de entrada e de investido', () => {
    render(<ProjecaoDoMes projecao={projecao} />)

    expect(screen.getByRole('group', { name: 'Resultado previsto' })).toHaveTextContent('R$ 1.610,37')
    expect(screen.getByRole('group', { name: 'Gasto até agora' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Investido no mês' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Entrada prevista' })).not.toBeInTheDocument()
  })
})
