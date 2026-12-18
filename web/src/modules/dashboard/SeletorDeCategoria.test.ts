import { describe, expect, it } from 'vitest'
import { areaVisivel } from './SeletorDeCategoria'

describe('areaVisivel', () => {
  it('com o teclado aberto, fica só na parte visível acima dele', () => {
    expect(areaVisivel({ innerHeight: 800 }, { height: 420, offsetTop: 0 })).toMatchObject({ top: 0, height: 420 })
  })

  it('acompanha a parte visível quando a página rola por baixo do teclado', () => {
    expect(areaVisivel({ innerHeight: 800 }, { height: 420, offsetTop: 120 })).toMatchObject({ top: 120, height: 420 })
  })

  it('sem visualViewport, ocupa a janela inteira', () => {
    expect(areaVisivel({ innerHeight: 800 }, null)).toMatchObject({ top: 0, height: 800 })
  })
})
