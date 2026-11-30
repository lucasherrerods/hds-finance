import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BotaoDeOcultarValores } from './BotaoDeOcultarValores'

describe('BotaoDeOcultarValores', () => {
  afterEach(() => delete document.documentElement.dataset.valores)

  it('esconde e mostra os valores da tela', () => {
    render(<BotaoDeOcultarValores />)

    fireEvent.click(screen.getByRole('button', { name: 'Esconder valores' }))
    expect(document.documentElement.dataset.valores).toBe('ocultos')

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar valores' }))
    expect(document.documentElement.dataset.valores).toBeUndefined()
  })

  it('não guarda a escolha no navegador', () => {
    render(<BotaoDeOcultarValores />)

    fireEvent.click(screen.getByRole('button', { name: 'Esconder valores' }))

    expect(localStorage.length).toBe(0)
  })
})
