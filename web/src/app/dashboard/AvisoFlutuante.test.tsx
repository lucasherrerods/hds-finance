import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AvisoFlutuante } from './AvisoFlutuante'

afterEach(() => vi.useRealTimers())

describe('AvisoFlutuante', () => {
  it('some sozinho depois de alguns segundos', () => {
    vi.useFakeTimers()
    const aoFechar = vi.fn()
    render(<AvisoFlutuante aviso={{ texto: 'Salvo.' }} aoFechar={aoFechar} />)

    expect(screen.getByRole('status')).toHaveTextContent('Salvo.')
    act(() => vi.advanceTimersByTime(6000))
    expect(aoFechar).toHaveBeenCalledOnce()
  })

  it('abre a pergunta num modal e só confirma no botão', () => {
    const aoConfirmar = vi.fn()
    render(
      <AvisoFlutuante
        aviso={{ texto: 'Mudou.', pergunta: { titulo: 'Aplicar às iguais?', texto: 'Todas?', confirmar: 'Aplicar', aoConfirmar } }}
        aoFechar={() => {}}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
    expect(aoConfirmar).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
