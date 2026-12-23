import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { SaldoDaConta } from './SaldoDaConta'

const saldo = { valor: 1234.5, em: '2026-10-31', informado: true, antesDoHistorico: 50 }

describe('SaldoDaConta', () => {
  afterEach(() => localStorage.clear())

  it('com uma conta, mostra só o banco e o valor', () => {
    render(<SaldoDaConta saldos={[saldo]} />)

    expect(screen.getByRole('region', { name: 'Saldo da conta' }).textContent).toMatch(/Saldo da conta · InterR\$\s1\.234,50$/)
  })

  it('avisa no título quando o saldo é só a soma do que foi importado', () => {
    render(<SaldoDaConta saldos={[{ ...saldo, informado: false }]} />)

    expect(screen.getByRole('heading', { name: 'Saldo estimado · Inter' })).toBeInTheDocument()
  })

  it('com várias contas, soma todas e mostra cada uma', () => {
    render(<SaldoDaConta saldos={[saldo, { ...saldo, valor: 100, banco: 'Santander' }, { ...saldo, valor: 20, informado: false, banco: 'BancoDoBrasil' }]} />)

    const regiao = screen.getByRole('region', { name: 'Saldo das contas' })
    expect(within(regiao).getByRole('heading', { name: 'Saldo nas contas' })).toBeInTheDocument()
    expect(regiao).toHaveTextContent(/R\$\s1\.354,50/)
    const contas = within(regiao).getAllByRole('listitem').map((c) => c.textContent)
    expect(contas).toEqual([expect.stringMatching(/^Inter.*1\.234,50$/), expect.stringMatching(/^Santander.*100,00$/), expect.stringMatching(/^Banco do Brasil \(estimado\).*20,00$/)])
  })

  it('esconde as contas escolhidas, lembra a escolha e volta ao jeito de uma conta só', () => {
    const saldos = [saldo, { ...saldo, valor: 100, banco: 'Itau' as const }]
    const { unmount } = render(<SaldoDaConta saldos={saldos} />)

    fireEvent.click(screen.getByRole('button', { name: 'Escolher contas' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Mostrar Itaú' }))

    expect(screen.getByRole('region', { name: 'Saldo da conta' })).toHaveTextContent(/Inter.*1\.234,50/)
    unmount()
    render(<SaldoDaConta saldos={saldos} />)
    expect(screen.queryByText('Itaú')).not.toBeInTheDocument()
  })

  it('não deixa esconder a última conta', () => {
    render(<SaldoDaConta saldos={[saldo, { ...saldo, banco: 'Itau' }]} />)

    fireEvent.click(screen.getByRole('button', { name: 'Escolher contas' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Mostrar Itaú' }))

    expect(screen.getByRole('switch', { name: 'Mostrar Inter' })).toBeDisabled()
  })
})
