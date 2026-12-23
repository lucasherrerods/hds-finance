import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { lerTemaSalvo } from '../tema/tema'
import { SeletorDeTema } from './SeletorDeTema'

it('marca o tema atual, troca ao escolher e lembra a escolha', () => {
  document.documentElement.dataset.tema = 'claro'
  render(<SeletorDeTema />)
  expect(screen.getByRole('button', { name: 'Claro' })).toHaveAttribute('aria-pressed', 'true')

  fireEvent.click(screen.getByRole('button', { name: 'Escuro' }))

  expect(screen.getByRole('button', { name: 'Escuro' })).toHaveAttribute('aria-pressed', 'true')
  expect(document.documentElement.dataset.tema).toBe('escuro')
  expect(lerTemaSalvo()).toBe('escuro')
  localStorage.clear()
  delete document.documentElement.dataset.tema
})
