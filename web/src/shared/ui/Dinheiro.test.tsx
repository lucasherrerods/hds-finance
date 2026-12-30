import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { formatarMoeda } from '../format/formatar'
import { Dinheiro } from './Dinheiro'

describe('Dinheiro', () => {
  it('separa os centavos sem mudar o que se lê', () => {
    const { container } = render(<Dinheiro>{formatarMoeda(-1234.5)}</Dinheiro>)

    expect(container).toHaveTextContent('-R$ 1.234,50')
    expect(container.querySelector('span > span')).toHaveTextContent(/^,50$/)
  })

  it('deixa como está o que não é valor', () => {
    const { container } = render(<Dinheiro>42,55%</Dinheiro>)

    expect(container.innerHTML).toBe('42,55%')
  })
})
