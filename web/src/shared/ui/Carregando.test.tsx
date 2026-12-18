import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Carregando } from './Carregando'

describe('Carregando', () => {
  it('avisa o leitor de tela do que está carregando', () => {
    render(<Carregando rotulo="Lendo o histórico…" />)
    expect(screen.getByRole('status')).toHaveTextContent('Lendo o histórico…')
  })

  it('em tela cheia, cobre a página toda', () => {
    render(<Carregando rotulo="Entrando…" telaCheia />)
    expect(screen.getByRole('status')).toHaveClass('fixed')
  })
})
