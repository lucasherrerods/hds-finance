import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Abertura, DURACAO_DA_ABERTURA } from './Abertura'

const comMovimento = (reduzir: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: reduzir }))
const abertura = () => screen.queryByTestId('abertura')

describe('Abertura', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    sessionStorage.clear()
    comMovimento(false)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it('toca ao entrar e sai sozinha', () => {
    render(<Abertura />)
    expect(abertura()).toBeInTheDocument()
    act(() => void vi.advanceTimersByTime(DURACAO_DA_ABERTURA))
    expect(abertura()).not.toBeInTheDocument()
  })

  it('não repete na mesma aba', () => {
    render(<Abertura />).unmount()
    render(<Abertura />)
    expect(abertura()).not.toBeInTheDocument()
  })

  it('um toque ou uma tecla pula', () => {
    const { unmount } = render(<Abertura />)
    fireEvent.click(abertura()!)
    expect(abertura()).not.toBeInTheDocument()
    unmount()

    sessionStorage.clear()
    render(<Abertura />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(abertura()).not.toBeInTheDocument()
  })

  it('não toca para quem pede menos movimento', () => {
    comMovimento(true)
    render(<Abertura />)
    expect(abertura()).not.toBeInTheDocument()
  })
})
