import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Simulador } from './Simulador'

afterEach(() => vi.unstubAllGlobals())

describe('Simulador', () => {
  it('manda o cenário para a api e explica a diferença por escrito', async () => {
    const chamada = vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            sobraDeCostume: 900,
            cortePorMes: 150,
            pontos: [
              { ano: 2026, mes: 12, atual: 900, simulado: 1050 },
              { ano: 2027, mes: 1, atual: 1800, simulado: 2100 },
            ],
          }),
          { status: 200 },
        ),
      ),
    )
    vi.stubGlobal('fetch', chamada)
    render(<Simulador recorrentes={[{ descricao: 'Streaming', categoria: 'Assinaturas', grupo: 'Assinaturas', valor: 50, dia: 10, situacao: 'Paga', valorNoMes: 50 }]} />)

    fireEvent.change(screen.getByLabelText('Cortar por mês (R$)'), { target: { value: '100' } })
    fireEvent.click(screen.getByLabelText(/Streaming/))
    fireEvent.click(screen.getByRole('button', { name: 'Simular' }))

    expect(await screen.findByText(/a mais/)).toHaveTextContent('+R$ 300,00')
    const corpo = JSON.parse((chamada.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)
    expect(corpo).toEqual({ cortePorMes: 100, compraAVista: 0, compraParcelada: 0, parcelas: 0, cortarRecorrentes: ['Streaming'] })
  })

  it('mostra a mensagem da api quando não dá para simular', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify({ title: 'Sem meses', detail: 'Inclua o extrato de pelo menos um mês fechado para simular.' }), { status: 404, headers: { 'Content-Type': 'application/problem+json' } }))))
    render(<Simulador recorrentes={[]} />)

    fireEvent.click(screen.getByRole('button', { name: 'Simular' }))

    expect(await screen.findByText(/pelo menos um mês fechado/)).toBeInTheDocument()
  })
})
