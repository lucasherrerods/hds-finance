import { describe, expect, it, vi } from 'vitest'
import { salvarDaDemonstracao } from './salvarDaDemonstracao'

const arquivo = (nome: string) => new File(['x'], nome)

describe('salvarDaDemonstracao', () => {
  it('manda cada arquivo guardado na demonstração para a conta e esquece do navegador', async () => {
    const enviar = vi.fn().mockResolvedValue({ ok: true, transacoesNovas: 3, duplicadas: 1, fechamento: '' })
    const esquecer = vi.fn()

    const mensagem = await salvarDaDemonstracao({
      ler: async () => ({ arquivos: [arquivo('a.ofx'), arquivo('b.csv')], ate: new Date() }),
      enviar,
      esquecer,
    })

    expect(enviar.mock.calls.map(([a]) => a.name)).toEqual(['a.ofx', 'b.csv'])
    expect(mensagem).toBe('O extrato da demonstração foi salvo na sua conta: 6 transações novas.')
    expect(esquecer).toHaveBeenCalledOnce()
  })

  it('sem arquivo guardado, explica que é preciso enviar de novo', async () => {
    const enviar = vi.fn()

    const mensagem = await salvarDaDemonstracao({ ler: async () => null, enviar, esquecer: vi.fn() })

    expect(enviar).not.toHaveBeenCalled()
    expect(mensagem).toMatch(/não achei o extrato da demonstração/i)
  })

  it('com falha, mostra o motivo e mantém o arquivo no navegador', async () => {
    const esquecer = vi.fn()

    const mensagem = await salvarDaDemonstracao({
      ler: async () => ({ arquivos: [arquivo('a.ofx')], ate: new Date() }),
      enviar: async () => ({ ok: false, mensagem: 'Arquivo inválido.' }),
      esquecer,
    })

    expect(mensagem).toBe('Arquivo inválido.')
    expect(esquecer).not.toHaveBeenCalled()
  })
})
