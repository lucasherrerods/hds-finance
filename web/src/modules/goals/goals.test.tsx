import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Objetivo } from './api'
import { CartaoDoObjetivo } from './CartaoDoObjetivo'
import { EditarObjetivo, GuardarNoObjetivo } from './EditarObjetivo'
import { fraseDoObjetivo } from './frases'

vi.mock('./api', () => ({ salvarObjetivo: vi.fn(), guardarNoObjetivo: vi.fn(), apagarObjetivo: vi.fn(), buscarVinculos: vi.fn() }))
const api = await import('./api')
beforeEach(() => void vi.mocked(api.buscarVinculos).mockResolvedValue(null))
afterEach(() => vi.resetAllMocks())

const viagem: Objetivo = {
  id: 7, nome: 'Viagem', tipo: 'Viagem', meta: 12000, guardado: 9000, falta: 3000, percentual: 75, realizado: false,
  prazo: '2027-07-01', porMes: 500, porMesNecessario: 428.58, chegaNoPrazo: true, previsao: '2027-06-01', vencido: false,
  titulos: [], percentualDaRendaFixa: null, links: [],
}

describe('fraseDoObjetivo', () => {
  it('diz se chega no prazo ou quanto falta guardar', () => {
    expect(fraseDoObjetivo(viagem)).toMatchObject({ tom: 'bom', texto: expect.stringContaining('chega no prazo') })
    expect(fraseDoObjetivo({ ...viagem, chegaNoPrazo: false, porMesNecessario: 1500 })).toMatchObject({ tom: 'atencao', texto: expect.stringMatching(/1\.500,00 por mês para dar tempo/) })
    expect(fraseDoObjetivo({ ...viagem, prazo: null, chegaNoPrazo: null, porMesNecessario: null })?.texto).toContain('chega em junho de 2027')
    expect(fraseDoObjetivo({ ...viagem, vencido: true })?.texto).toContain('prazo passou')
    expect(fraseDoObjetivo({ ...viagem, realizado: true })).toBeNull()
  })
})

describe('Objetivos', () => {
  it('o realizado é marcado por escrito, não só pela cor', () => {
    render(<CartaoDoObjetivo objetivo={{ ...viagem, realizado: true, percentual: 100 }} aoGuardar={vi.fn()} aoEditar={vi.fn()} />)

    expect(screen.getByText('Objetivo realizado!')).toBeInTheDocument()
  })

  it('cria com os valores escritos como no Brasil', async () => {
    vi.mocked(api.salvarObjetivo).mockResolvedValue({ ok: true })
    const aoSalvar = vi.fn()
    render(<EditarObjetivo aoFechar={vi.fn()} aoSalvar={aoSalvar} />)

    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Notebook' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Compra' }))
    fireEvent.change(screen.getByLabelText(/Quanto quer juntar/), { target: { value: '6.000,50' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await vi.waitFor(() => expect(aoSalvar).toHaveBeenCalled())
    expect(api.salvarObjetivo).toHaveBeenCalledWith({ nome: 'Notebook', tipo: 'Compra', meta: 6000.5, guardado: 0, porMes: null, prazo: null, titulos: [], percentualDaRendaFixa: null, links: [] }, undefined)
  })

  it('vincula CDBs, usa uma parte da renda fixa e guarda os links', async () => {
    vi.mocked(api.salvarObjetivo).mockResolvedValue({ ok: true })
    vi.mocked(api.buscarVinculos).mockResolvedValue({
      rendaFixaPorMes: 750,
      titulos: [
        { titulo: 'CDB1', nome: 'CDB BANCO', vencimento: '2028-01-10', valor: 1000.5, objetivoId: null },
        { titulo: 'CDB2', nome: 'CDB BANCO', vencimento: '2029-01-10', valor: 500, objetivoId: null },
        { titulo: 'CDB3', nome: 'CDB DE OUTRO', vencimento: null, valor: 70, objetivoId: 9 },
      ],
    })
    render(<EditarObjetivo aoFechar={vi.fn()} aoSalvar={vi.fn()} />)

    fireEvent.click(await screen.findByRole('checkbox', { name: /10\/01\/2028/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: /10\/01\/2029/ }))
    expect(screen.queryByText('CDB DE OUTRO')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Quanto já guardou')).toHaveTextContent('1.500,50')

    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Carro' } })
    fireEvent.change(screen.getByLabelText(/Quanto quer juntar/), { target: { value: '15000' } })
    fireEvent.change(screen.getByLabelText(/% da renda fixa/), { target: { value: '40' } })
    expect(screen.getByText(/Dá R\$\s300,00 por mês/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar link' }))
    fireEvent.change(screen.getByLabelText('Endereço do link 1'), { target: { value: 'exemplo.com/carro' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    await vi.waitFor(() => expect(api.salvarObjetivo).toHaveBeenCalled())
    expect(api.salvarObjetivo).toHaveBeenCalledWith(
      expect.objectContaining({ guardado: 1500.5, porMes: 300, titulos: ['CDB1', 'CDB2'], percentualDaRendaFixa: 40, links: [{ endereco: 'https://exemplo.com/carro', nome: null }] }),
      undefined,
    )
  })

  it('o objetivo com valor fixo por mês continua com ele até a pessoa trocar', async () => {
    vi.mocked(api.buscarVinculos).mockResolvedValue({ rendaFixaPorMes: 750, titulos: [] })
    render(<EditarObjetivo objetivo={viagem} aoFechar={vi.fn()} aoSalvar={vi.fn()} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Usar uma parte da renda fixa' }))
    expect(screen.getByLabelText(/% da renda fixa/)).toBeInTheDocument()
  })

  it('o vinculado não tem botão de guardar, e os links abrem fora sem dizer de onde vieram', () => {
    const objetivo = { ...viagem, titulos: ['CDB1'], links: [{ endereco: 'https://www.exemplo.com/1', nome: null }] }
    render(<CartaoDoObjetivo objetivo={objetivo} aoGuardar={vi.fn()} aoEditar={vi.fn()} />)

    expect(screen.queryByRole('button', { name: /valor guardado/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'exemplo.com' })).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('não deixa tirar mais do que foi guardado', () => {
    render(<GuardarNoObjetivo objetivo={viagem} aoFechar={vi.fn()} aoSalvar={vi.fn()} />)

    fireEvent.change(screen.getByLabelText(/Valor/), { target: { value: '9.001' } })
    fireEvent.click(screen.getByRole('button', { name: 'Tirar' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Você guardou')
    expect(api.guardarNoObjetivo).not.toHaveBeenCalled()
  })
})
