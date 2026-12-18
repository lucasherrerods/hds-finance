import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AnomaliasDoMes } from './AnomaliasDoMes'

describe('AnomaliasDoMes', () => {
  it('explica cada aviso por escrito', () => {
    render(
      <AnomaliasDoMes
        anomalias={[
          { tipo: 'ForaDoPadrao', chave: 'a', data: '2026-10-05', descricao: 'Restaurante Caro', categoria: 'Restaurantes', valor: 480, referencia: 47.5 },
          { tipo: 'PossivelDuplicada', chave: 'b', data: '2026-10-07', descricao: 'Streaming Exemplo', categoria: 'Assinaturas', valor: 89.9, referencia: 89.9 },
        ]}
      />,
    )

    expect(screen.getByText(/costume da categoria é R\$\s47,50/)).toBeTruthy()
    expect(screen.getByText(/pode ser cobrança em dobro/)).toBeTruthy()
  })

  it('sem avisos, não mostra nada', () => {
    const { container } = render(<AnomaliasDoMes anomalias={[]} />)
    expect(container.innerHTML).toBe('')
  })
})
