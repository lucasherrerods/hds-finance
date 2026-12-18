import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Arquitetura } from './Arquitetura'
import { pecasDoModo } from './pecas'

afterEach(() => vi.unstubAllGlobals())

function servidorCom(resposta: Response | Error) {
  vi.stubGlobal('fetch', vi.fn(() => (resposta instanceof Error ? Promise.reject(resposta) : Promise.resolve(resposta))))
}

describe('pecasDoModo', () => {
  it('a demonstração não tem banco nem e-mail', () => {
    const nomes = pecasDoModo('demonstracao').map((p) => p.nome)
    expect(nomes).toContain('RepositorioEmMemoria')
    expect(nomes).not.toContain('RepositorioPostgres')
    expect(nomes).not.toContain('IEnvioDeEmail')
  })
})

describe('Arquitetura', () => {
  it('trocar de modo mostra quais peças entram', async () => {
    servidorCom(new Error('sem rede'))
    render(<Arquitetura />)

    expect(screen.getByRole('button', { name: 'RepositorioPostgres (não entra neste modo)' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Conta/ }))
    expect(screen.getByRole('button', { name: 'RepositorioPostgres' })).toBeInTheDocument()
  })

  it('clicar numa peça mostra o que ela faz e o link do código', async () => {
    servidorCom(new Error('sem rede'))
    render(<Arquitetura />)

    fireEvent.click(screen.getByRole('button', { name: 'LeitorOfx e LeitorCsv' }))
    expect(screen.getByRole('heading', { name: 'LeitorOfx e LeitorCsv' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /ver o código/i })).toHaveAttribute(
      'href',
      'https://github.com/lucasherrerods/hds-finance/tree/main/api/src/HdsFinance.Infrastructure/Extratos',
    )
  })

  it('mostra os números públicos do servidor', async () => {
    servidorCom(
      new Response(JSON.stringify({ desde: '2026-12-18T10:00:00Z', extratosLidosNaDemo: 42, extratosRecusadosNaDemo: 3, tempoMedioDaLeituraEmMs: 18 }), { status: 200 }),
    )
    render(<Arquitetura />)

    expect(await screen.findByText('42')).toBeInTheDocument()
    expect(screen.getByText('18 ms')).toBeInTheDocument()
  })

  it('avisa quando o servidor não responde', async () => {
    servidorCom(new Error('sem rede'))
    render(<Arquitetura />)

    expect(await screen.findByText(/não respondeu/)).toBeInTheDocument()
  })
})
