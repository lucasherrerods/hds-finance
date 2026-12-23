import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DivisaoDasSaidas } from './DivisaoDasSaidas'

// O Intl separa "R$" do número com um espaço que não quebra.
const texto = (elemento: HTMLElement) => elemento.textContent?.replace(/\s/g, ' ')

describe('DivisaoDasSaidas', () => {
  it('soma os gastos na conta e no cartão e mostra a fatura paga à parte', () => {
    const { container } = render(<DivisaoDasSaidas porMeio={{ naConta: 200, noCartao: 160, aConfirmar: 0 }} faturaPaga={70} />)

    expect(texto(container)).toContain('Gastos do mês: R$ 200,00 direto na conta + R$ 160,00 em compras no cartão.')
    expect(texto(container)).toContain('Fatura paga no mês: R$ 70,00, fora das saídas')
  })

  it('sem fatura paga, mostra só os gastos', () => {
    const { container } = render(<DivisaoDasSaidas porMeio={{ naConta: 200, noCartao: 160, aConfirmar: 0 }} />)

    expect(texto(container)).not.toContain('Fatura paga')
  })

  it('não aparece quando tudo saiu da conta e não houve fatura', () => {
    const { container } = render(<DivisaoDasSaidas porMeio={{ naConta: 200, noCartao: 0, aConfirmar: 0 }} faturaPaga={0} />)

    expect(container).toBeEmptyDOMElement()
  })
})
