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

/** Um Scriptable de mentira: guarda os textos que o widget escreve, para ver o que fica à mostra. */
async function rodar(familia: string, parametro = '', dados: unknown = resumo) {
  const textos: string[] = []
  const elemento = (): Record<string, unknown> => {
    const e: Record<string, unknown> = {}
    e.addStack = () => elemento()
    e.addText = (t: string) => (textos.push(t), elemento())
    e.addImage = () => elemento()
    e.addSpacer = () => elemento()
    for (const f of ['layoutVertically', 'centerAlignContent', 'setPadding', 'centerAlignImage', 'centerAlignText']) e[f] = () => {}
    return e
  }
  class Desenho {
    [k: string]: unknown
    constructor() {
      return new Proxy(this, { get: (alvo, nome) => (nome === 'getImage' ? () => ({}) : nome in alvo ? alvo[nome as string] : () => {}) })
    }
  }
  class Caminho {
    move() {}
    addLine() {}
    addQuadCurve() {}
    addPath() {}
    closeSubpath() {}
    addRoundedRect() {}
  }
  class Cor {
    hex: string
    constructor(hex: string) {
      this.hex = hex
    }
    static white = () => new Cor('#fff')
    static dynamic = (a: Cor) => a
  }
  const ambiente = {
    Keychain: { contains: () => true, get: () => 'hds_teste', set() {}, remove() {} },
    Alert: class {},
    args: { widgetParameter: parametro },
    config: { widgetFamily: familia, runsInWidget: true },
    Request: class {
      headers = {}
      response = { statusCode: 200 }
      loadJSON = async () => dados
    },
    ListWidget: class {
      constructor() {
        return elemento()
      }
    },
    Script: { setWidget() {}, complete() {} },
    Color: Cor,
    Font: new Proxy({}, { get: () => () => ({}) }),
    DrawContext: Desenho,
    Path: Caminho,
    Point: class {
      x: number
      y: number
      constructor(x: number, y: number) {
        this.x = x
        this.y = y
      }
    },
    Rect: class {},
    Size: class {},
    LinearGradient: class {},
    SFSymbol: { named: () => ({ image: {} }) },
  }
  const corpo = scriptDoWidget('https://exemplo.com/api/admin')
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor
  await new AsyncFunction(...Object.keys(ambiente), corpo)(...Object.values(ambiente))
  return textos
}

const resumo = {
  livre: 1234.5, livrePorDia: 98.7, percentualUsado: 63, diasQueFaltam: 12, gastoAteAgora: 753.4,
  gastoDeHoje: 20, limiteDeHoje: 80, restaHoje: 60, ultimosSeteDias: [10, 40, 25, 60, 80, 45, 20], contraMesPassado: 8,
}

describe('widget na tela inicial', () => {
  it.each(['small', 'medium', 'large'])('no %s, mostra só porcentagens e a comparação, sem valores em R$', async (familia) => {
    const textos = await rodar(familia)

    expect(textos.join(' ')).not.toContain('R$')
    expect(textos.join(' ')).toMatch(familia === 'large' ? /Mês livre 37%/ : /37% livre/)
    if (familia !== 'small') expect(textos).toContain('↗ +8%')
  })

  it('com o parâmetro "valores", mostra os R$', async () => {
    expect((await rodar('large', 'valores')).join(' ')).toContain('R$')
  })

  it('sem mês passado para comparar, não mostra a comparação', async () => {
    const textos = await rodar('large', '', { ...resumo, contraMesPassado: null })

    expect(textos.join(' ')).not.toContain('vs. mês passado')
  })
})
