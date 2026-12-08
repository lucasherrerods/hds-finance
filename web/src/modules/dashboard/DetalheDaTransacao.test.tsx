import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DetalheDaTransacao } from './DetalheDaTransacao'

const gasto = { data: '2026-11-05', descricao: 'Aluguel Exemplo', categoria: 'Aluguel e condomínio', valor: -1500 }
const entrada = { data: '2026-11-01', descricao: 'Salario', categoria: 'Entrada', valor: 4000 }

function abrir(transacao: typeof gasto, aoMarcarRecorrente = vi.fn()) {
  const aoFechar = vi.fn()
  render(
    <DetalheDaTransacao
      transacao={transacao}
      historico={[transacao]}
      edicao={{ categorias: [], aoMudar: vi.fn(), aoOcultar: vi.fn(), aoMarcarRecorrente }}
      aoEscolher={vi.fn()}
      aoFechar={aoFechar}
    />,
  )
  return { aoMarcarRecorrente, aoFechar }
}

describe('DetalheDaTransacao', () => {
  it('marca um gasto como recorrente e fecha', () => {
    const { aoMarcarRecorrente, aoFechar } = abrir(gasto)

    fireEvent.click(screen.getByRole('button', { name: /marcar como recorrente/i }))

    expect(aoMarcarRecorrente).toHaveBeenCalledWith(gasto)
    expect(aoFechar).toHaveBeenCalled()
  })

  it('entrada não oferece virar recorrente', () => {
    abrir(entrada)

    expect(screen.queryByRole('button', { name: /marcar como recorrente/i })).not.toBeInTheDocument()
  })
})
