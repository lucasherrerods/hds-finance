import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MemoryRouter } from 'react-router'
import { Cabecalho as CabecalhoSemRota, ComoUsar, Duvidas, Inicio as InicioSemRota, Privacidade, Rodape } from '.'

const Cabecalho = () => (
  <MemoryRouter>
    <CabecalhoSemRota />
  </MemoryRouter>
)
const Inicio = () => (
  <MemoryRouter>
    <InicioSemRota />
  </MemoryRouter>
)

describe('landing', () => {
  it('o cabeçalho leva a cada seção da página e à arquitetura', () => {
    render(<Cabecalho />)

    const navegacao = screen.getByRole('navigation', { name: 'Seções' })
    expect(within(navegacao).getByRole('link', { name: 'Como funciona' })).toHaveAttribute('href', '/#como-usar')
    expect(within(navegacao).getByRole('link', { name: 'Dúvidas' })).toHaveAttribute('href', '/#duvidas')
    expect(within(navegacao).getAllByRole('link')).toHaveLength(4)
    expect(within(navegacao).getByRole('link', { name: 'Arquitetura' })).toHaveAttribute('href', '/arquitetura')
    expect(within(navegacao).getByRole('link', { name: 'Privacidade' })).toHaveAttribute('href', '/#privacidade')
  })

  it('o botão de tema alterna entre claro e escuro', () => {
    document.documentElement.dataset.tema = 'claro'
    render(<Cabecalho />)

    fireEvent.click(screen.getByRole('button', { name: /tema escuro/i }))

    expect(document.documentElement.dataset.tema).toBe('escuro')
    expect(screen.getByRole('button', { name: /tema claro/i })).toBeInTheDocument()
  })

  it('o início mostra os bancos aceitos', () => {
    render(<Inicio />)

    const bancos = screen.getByRole('list', { name: 'Bancos aceitos' })
    expect(within(bancos).getAllByRole('listitem')).toHaveLength(5)
    for (const nome of ['Inter', 'Nubank', 'Itaú', 'Banco do Brasil', 'Santander']) expect(within(bancos).getByText(nome)).toBeInTheDocument()
  })

  it('o início chama para testar com o próprio extrato', () => {
    render(<Inicio />)

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /testar com meu extrato/i })).toHaveAttribute('href', '/testar')
  })

  it('o exemplo do início deixa claro que os dados são fictícios e mostra as maiores categorias', () => {
    render(<Inicio />)

    const exemplo = screen.getByRole('figure', { name: /exemplo/i })
    expect(within(exemplo).getByText(/dados fictícios/i)).toBeInTheDocument()
    expect(within(exemplo).getAllByRole('listitem')).toHaveLength(3)
  })

  it('como usar explica os três passos', () => {
    render(<ComoUsar />)

    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('a seção de privacidade avisa que nada é armazenado', () => {
    render(<Privacidade />)

    expect(screen.getByRole('heading', { name: /privacidade/i })).toBeInTheDocument()
    expect(screen.getAllByText(/nada|nunca/i).length).toBeGreaterThan(0)
  })
})

describe('dúvidas', () => {
  it('cada pergunta abre a resposta ao clicar', () => {
    render(<Duvidas />)

    expect(screen.getByRole('heading', { name: 'Antes de começar' })).toBeInTheDocument()
    const pergunta = screen.getByRole('button', { name: 'Preciso conectar minha conta bancária?' })
    expect(pergunta).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText(/exporta o extrato no app do próprio banco/i)).not.toBeInTheDocument()

    fireEvent.click(pergunta)

    expect(pergunta).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(/exporta o extrato no app do próprio banco/i)).toBeInTheDocument()
  })
})

describe('rodapé', () => {
  it('leva ao repositório e ao perfil do autor e mostra o copyright', () => {
    render(<Rodape />, { wrapper: MemoryRouter })

    expect(screen.getByRole('link', { name: /github/i })).toHaveAttribute('href', 'https://github.com/lucasherrerods/hds-finance')
    expect(screen.getByRole('link', { name: /linkedin/i })).toHaveAttribute('href', 'https://www.linkedin.com/in/lucasherrero/')
    expect(screen.getByText(/© 2026 hds finance/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Política de Privacidade' })).toHaveAttribute('href', '/privacidade')
  })
})
