import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Objetivo } from './api'
import { CartaoDoObjetivo } from './CartaoDoObjetivo'
import { EditarObjetivo, GuardarNoObjetivo } from './EditarObjetivo'
import { fraseDoObjetivo } from './frases'

vi.mock('./api', () => ({ salvarObjetivo: vi.fn(), guardarNoObjetivo: vi.fn(), apagarObjetivo: vi.fn() }))
const api = await import('./api')
afterEach(() => vi.resetAllMocks())

const viagem: Objetivo = {
  id: 7, nome: 'Viagem', tipo: 'Viagem', meta: 12000, guardado: 9000, falta: 3000, percentual: 75, realizado: false,
  prazo: '2027-07-01', porMes: 500, porMesNecessario: 428.58, chegaNoPrazo: true, previsao: '2027-06-01', vencido: false,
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
    expect(api.salvarObjetivo).toHaveBeenCalledWith({ nome: 'Notebook', tipo: 'Compra', meta: 6000.5, guardado: 0, porMes: null, prazo: null }, undefined)
  })

  it('não deixa tirar mais do que foi guardado', () => {
    render(<GuardarNoObjetivo objetivo={viagem} aoFechar={vi.fn()} aoSalvar={vi.fn()} />)

    fireEvent.change(screen.getByLabelText(/Valor/), { target: { value: '9.001' } })
    fireEvent.click(screen.getByRole('button', { name: 'Tirar' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Você guardou')
    expect(api.guardarNoObjetivo).not.toHaveBeenCalled()
  })
})
