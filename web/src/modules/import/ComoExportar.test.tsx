import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ComoExportar } from './ComoExportar'

const atual = () => screen.getAllByRole('button').find((b) => b.getAttribute('aria-current') === 'step')

describe('ComoExportar', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('mostra o formato que cada banco exporta', () => {
    render(<ComoExportar />)
    expect(screen.getByRole('button', { name: /exporte em ofx ou csv/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Itaú' }))
    expect(screen.getByRole('button', { name: /exporte em pdf/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Nubank' }))
    expect(screen.getByRole('button', { name: /exporte em csv/i })).toBeInTheDocument()
  })

  it('passa os passos sozinha e recomeça', () => {
    render(<ComoExportar />)
    expect(atual()).toHaveTextContent(/abra o extrato/i)

    act(() => void vi.advanceTimersByTime(3000))
    expect(atual()).toHaveTextContent(/exporte/i)
    act(() => void vi.advanceTimersByTime(3000))
    expect(atual()).toHaveTextContent(/solte/i)
    act(() => void vi.advanceTimersByTime(3000))
    expect(atual()).toHaveTextContent(/abra o extrato/i)
  })

  it('pausa pelo botão e ao escolher um passo', () => {
    render(<ComoExportar />)
    fireEvent.click(screen.getByRole('button', { name: 'Pausar animação' }))
    act(() => void vi.advanceTimersByTime(9000))
    expect(atual()).toHaveTextContent(/abra o extrato/i)

    fireEvent.click(screen.getByRole('button', { name: 'Continuar animação' }))
    fireEvent.click(screen.getByRole('button', { name: /solte/i }))
    act(() => void vi.advanceTimersByTime(9000))
    expect(atual()).toHaveTextContent(/solte/i)
  })
})
