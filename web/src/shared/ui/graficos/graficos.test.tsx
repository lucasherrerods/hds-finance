import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Distribuicao } from './Distribuicao'
import { Medidor } from './Medidor'
import { Ranking } from './Ranking'
import { Sparkline } from './Sparkline'

const reais = (v: number) => `R$ ${v}`

describe('gráficos compartilhados', () => {
  it('a linha pequena precisa de dois pontos', () => {
    const { rerender } = render(<Sparkline valores={[1]} />)
    expect(screen.queryByTestId('sparkline')).toBeNull()
    rerender(<Sparkline valores={[1, 3, 2]} />)
    expect(screen.getByTestId('sparkline')).toBeTruthy()
  })

  it('o medidor diz o número por escrito', () => {
    render(<Medidor valor={27} rotulo="Guardado" centro="27%" />)
    expect(screen.getByRole('group', { name: 'Guardado: 27%' })).toBeTruthy()
  })

  it('a distribuição junta o que passa do máximo em Outros e escreve o percentual', () => {
    render(
      <Distribuicao
        rotulo="Gastos"
        formatar={reais}
        maximo={2}
        partes={[{ rotulo: 'A', valor: 50 }, { rotulo: 'B', valor: 30 }, { rotulo: 'C', valor: 20 }]}
      />,
    )
    expect(screen.getByText('Outros')).toBeTruthy()
    expect(screen.getByText('50%')).toBeTruthy()
  })

  it('o ranking mostra o sinal por escrito, não só pela cor', () => {
    render(<Ranking rotulo="Mudanças" formatar={reais} subirEBom={false} itens={[{ rotulo: 'Transporte', valor: 200 }, { rotulo: 'Mercado', valor: -50 }]} />)
    expect(screen.getByText('Transporte').closest('li')!.textContent).toContain('+R$ 200')
    expect(screen.getByText('Mercado').closest('li')!.textContent).toContain('−R$ 50')
  })
})

describe('Rosca e Barra', () => {
  it('a rosca mostra o centro escrito', async () => {
    const { Rosca } = await import('./Rosca')
    render(<Rosca fatias={[{ rotulo: 'A', valor: 1 }]} centro="R$ 10" />)
    expect(screen.getByText('R$ 10')).toBeTruthy()
  })

  it('a barra fica entre 2% e 100%', async () => {
    const { larguraDa } = await import('./Barra')
    expect([larguraDa(3), larguraDa(0), larguraDa(0.5)]).toEqual(['100%', '2%', '50%'])
  })
})
