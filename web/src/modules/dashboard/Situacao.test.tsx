import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Situacao } from './Situacao'

const fatura = { vencimento: '2026-11-02', total: 100, gasto: 100, paga: false, compras: [] }

describe('Situacao', () => {
  it('a fatura aberta aparece como aberta, em amarelo', () => {
    render(<Situacao fatura={{ ...fatura, total: null, aberta: true }} />)
    expect(screen.getByText('Aberta').closest('span')).toHaveClass('text-atencao')
  })

  it('a fechada sem pagamento no extrato continua como antes', () => {
    render(<Situacao fatura={fatura} />)
    expect(screen.getByText('Pagamento não encontrado')).toBeInTheDocument()
  })

  it('sem como saber, não mostra nada', () => {
    const { container } = render(<Situacao fatura={{ ...fatura, paga: null }} />)
    expect(container).toBeEmptyDOMElement()
  })
})
