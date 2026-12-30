import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { escolherNoSeletor } from '../../testes.seletor'
import { Seletor } from './Seletor'

const opcoes = [
  { valor: '', rotulo: 'Todas' },
  { valor: 'a', rotulo: 'Água', grupo: 'Casa' },
  { valor: 'l', rotulo: 'Luz', grupo: 'Casa' },
  { valor: 'c', rotulo: 'Cinema', grupo: 'Lazer' },
]

function abrir(valor = '') {
  const aoMudar = vi.fn()
  render(<Seletor rotulo="Categoria" valor={valor} opcoes={opcoes} aoMudar={aoMudar} />)
  return { aoMudar, campo: screen.getByRole('combobox', { name: 'Categoria' }) }
}

describe('Seletor', () => {
  it('mostra a escolhida, abre a lista e avisa a troca', () => {
    const { aoMudar, campo } = abrir('l')
    expect(campo).toHaveTextContent('Luz')
    escolherNoSeletor('Categoria', 'Cinema')
    expect(aoMudar).toHaveBeenCalledExactlyOnceWith('c')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('funciona só com o teclado: setas, letras sem acento, Enter e Esc', () => {
    const { aoMudar, campo } = abrir()
    fireEvent.keyDown(campo, { key: 'ArrowDown' })
    fireEvent.keyDown(campo, { key: 'End' })
    fireEvent.keyDown(campo, { key: 'ArrowUp' })
    fireEvent.keyDown(campo, { key: 'Enter' })
    expect(aoMudar).toHaveBeenLastCalledWith('l')

    fireEvent.keyDown(campo, { key: 'a' })
    fireEvent.keyDown(campo, { key: 'Enter' })
    expect(aoMudar).toHaveBeenLastCalledWith('a')

    fireEvent.click(campo)
    fireEvent.keyDown(campo, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(aoMudar).toHaveBeenCalledTimes(2)
  })

  it('fecha no toque fora e não avisa quando nada mudou', () => {
    const { aoMudar, campo } = abrir('l')
    fireEvent.click(campo)
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    escolherNoSeletor('Categoria', 'Luz')
    expect(aoMudar).not.toHaveBeenCalled()
  })
})
