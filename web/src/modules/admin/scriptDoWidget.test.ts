import { describe, expect, it } from 'vitest'
import { scriptDoWidget } from './scriptDoWidget'

describe('script do widget', () => {
  it('leva o endereço da api e lê o token do Keychain, sem token no texto', () => {
    const script = scriptDoWidget('https://exemplo.com/api/admin')

    expect(script).toContain('const API = "https://exemplo.com/api/admin"')
    expect(script).toContain('API + "/atalho/resumo"')
    expect(script).toContain('Keychain.get(CHAVE)')
    expect(script).not.toMatch(/hds_[A-Za-z0-9_-]{10,}/)
  })
})
