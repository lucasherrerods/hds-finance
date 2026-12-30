import { describe, expect, it } from 'vitest'
import { areaVisivel, posicaoDaLista } from './useListaFlutuante'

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

describe('posicaoDaLista', () => {
  const janela = { innerWidth: 400, innerHeight: 800 }
  const medidas = { largura: 200, altura: 300, alinhar: 'esquerda' as const }

  it('fica embaixo do botão quando cabe', () => {
    expect(posicaoDaLista({ top: 100, bottom: 140, left: 20, right: 120 }, medidas, janela)).toMatchObject({ top: 148, left: 20, maxHeight: 300 })
  })

  it('sobe perto do fim da tela e não passa da borda', () => {
    expect(posicaoDaLista({ top: 700, bottom: 740, left: 350, right: 390 }, medidas, janela)).toMatchObject({ bottom: 108, left: 192, maxHeight: 300 })
  })
})
