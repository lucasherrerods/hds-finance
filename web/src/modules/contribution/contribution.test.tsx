import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Simulacao } from './api'
import { PlanejarAporte } from './PlanejarAporte'

vi.mock('./api', () => ({
  RENDA_FIXA: 'RENDA_FIXA', simularAporte: vi.fn(), guardarMetas: vi.fn(), guardarPlano: vi.fn(), buscarPlanos: vi.fn(), apagarPlano: vi.fn(), explicarAporte: vi.fn(),
}))
vi.mock('../admin', async (original) => ({ ...(await original<object>()), buscarPreferenciasDaIa: vi.fn(), definirPreferenciasDaIa: vi.fn() }))
const api = await import('./api')
const admin = await import('../admin')

const base = { valorHoje: 1000, percentualHoje: 20, percentualDepois: 21, travado: false }
const simulacao: Simulacao = {
  aporte: 1500, percentual: 30, mesDaBase: '2026-12', entradas: 5000, sugerido: 1500, livre: 2000, dataDaPosicao: '2026-12-29', totalHoje: 5000, sobra: 20,
  compras: [
    { ...base, chave: 'ABCD3', nome: 'EMPRESA', codigo: 'ABCD3', preco: 40, precoDaCotacao: true, meta: 20, quantidade: 12, compra: 480 },
    { ...base, chave: 'EFGH11', nome: 'FUNDO', codigo: 'EFGH11', preco: 10, precoDaCotacao: false, meta: 30, quantidade: 25, compra: 250 },
    { ...base, chave: 'RENDA_FIXA', nome: 'Renda fixa', codigo: null, preco: null, precoDaCotacao: false, meta: 50, quantidade: 0, compra: 750 },
  ],
}

beforeEach(() => {
  vi.mocked(api.simularAporte).mockResolvedValue({ ok: true, dados: simulacao })
  vi.mocked(admin.buscarPreferenciasDaIa).mockResolvedValue({ ok: true, sugerirAoImportar: false, explicarAporte: false })
})
// Desmonta antes de apagar as respostas simuladas: um efeito ainda na fila chamaria a api sem resposta.
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

const digitar = (rotulo: string, valor: string) => {
  const campo = screen.getByLabelText(rotulo)
  fireEvent.change(campo, { target: { value: valor } })
  fireEvent.blur(campo)
}

describe('PlanejarAporte', () => {
  it('sugere o valor, diz de onde veio e mostra a compra de cada ativo', async () => {
    render(<PlanejarAporte aoFechar={vi.fn()} />)

    expect(await screen.findByText(/30% das entradas de dezembro de 2026/)).toBeInTheDocument()
    expect(screen.getByText(/sobram R\$\s500,00/)).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: 'ABCD3' })).toHaveTextContent('R$ 480,00')
    expect(within(screen.getByRole('listitem', { name: 'EFGH11' })).getByText(/Preço do arquivo da B3/)).toBeInTheDocument()
    expect(api.explicarAporte).not.toHaveBeenCalled()
  })

  it('mexer nas cotas prende o ativo, e mexer na meta manda todas as da bolsa', async () => {
    render(<PlanejarAporte aoFechar={vi.fn()} />)
    await screen.findByLabelText('Cotas de ABCD3')

    digitar('Cotas de ABCD3', '5')
    await vi.waitFor(() => expect(api.simularAporte).toHaveBeenLastCalledWith({ travados: { ABCD3: 5 } }))
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Recomeçar' })).toBeInTheDocument())
    digitar('Meta de EFGH11', '35')
    await vi.waitFor(() => expect(api.simularAporte).toHaveBeenLastCalledWith({ travados: { ABCD3: 5 }, metas: { ABCD3: 20, EFGH11: 35 } }))
  })

  it('duas mudanças seguidas se somam, mesmo antes de a primeira resposta chegar', async () => {
    render(<PlanejarAporte aoFechar={vi.fn()} />)
    await screen.findByLabelText('Cotas de ABCD3')
    vi.mocked(api.simularAporte).mockReturnValueOnce(new Promise(() => {}))

    digitar('Cotas de ABCD3', '5')
    digitar('Preço de EFGH11', '9,5')

    await vi.waitFor(() => expect(api.simularAporte).toHaveBeenLastCalledWith({ travados: { ABCD3: 5 }, precos: { EFGH11: 9.5 } }))
  })

  it('valor recusado mostra o motivo e não estraga o plano', async () => {
    render(<PlanejarAporte aoFechar={vi.fn()} />)
    await screen.findByLabelText('Meta de ABCD3')
    vi.mocked(api.simularAporte).mockResolvedValueOnce({ ok: false, mensagem: 'As metas da bolsa passam de 100%.' })

    digitar('Meta de ABCD3', '90')

    expect(await screen.findByRole('alert')).toHaveTextContent('passam de 100%')
    expect(screen.getByLabelText('Meta de ABCD3')).toHaveValue('20')
  })

  it('guarda o plano com o motivo e mostra como os preços andaram', async () => {
    vi.mocked(api.guardarPlano).mockResolvedValue({ ok: true, dados: null })
    vi.mocked(api.buscarPlanos).mockResolvedValue({
      ok: true,
      dados: { precosDeHoje: { ABCD3: 44 }, planos: [{ id: 1, data: '2026-12-30', aporte: 1500, motivo: 'Voltar para a meta', itens: [{ nome: 'EMPRESA', codigo: 'ABCD3', valor: 480, quantidade: 12, preco: 40 }] }] },
    })
    render(<PlanejarAporte aoFechar={vi.fn()} />)

    fireEvent.change(await screen.findByLabelText(/Por que você decidiu/), { target: { value: 'Voltar para a meta' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar plano' }))

    expect(await screen.findByText(/hoje R\$\s44,00 \(\+10%\)/)).toBeInTheDocument()
    expect(api.guardarPlano).toHaveBeenCalledWith({ aporte: 1500, percentual: 30, metas: { ABCD3: 20, EFGH11: 30 } }, 'Voltar para a meta')
  })

  it('a IA só explica depois de ligada', async () => {
    vi.mocked(admin.definirPreferenciasDaIa).mockResolvedValue({ ok: true })
    vi.mocked(api.explicarAporte).mockResolvedValue({ ok: true, dados: { resposta: 'Estava abaixo da meta.' } })
    render(<PlanejarAporte aoFechar={vi.fn()} />)

    const chave = await screen.findByRole('switch', { name: 'Explicações da IA' })
    await vi.waitFor(() => expect(chave).toBeEnabled())
    expect(screen.queryByRole('button', { name: 'Por que ficou assim?' })).not.toBeInTheDocument()
    fireEvent.click(chave)
    fireEvent.click(await screen.findByRole('button', { name: 'Por que ficou assim?' }))

    expect(await screen.findByText('Estava abaixo da meta.')).toBeInTheDocument()
    expect(admin.definirPreferenciasDaIa).toHaveBeenCalledWith({ explicarAporte: true })
    expect(api.explicarAporte).toHaveBeenCalledWith({ aporte: 1500 }, 'Por que ficou assim?', [])
  })

  it('sem a posição da B3, diz o que falta', async () => {
    vi.mocked(api.simularAporte).mockResolvedValue({ ok: false, mensagem: 'Inclua o Excel de posição.' })
    render(<PlanejarAporte aoFechar={vi.fn()} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Inclua o Excel')
  })
})
