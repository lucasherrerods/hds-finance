import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

const FOLGA = 8

export const temPopover = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype

type Medidas = { largura: number; altura: number; alinhar: 'esquerda' | 'direita' }

/** Abaixo do botão; sobe quando não cabe embaixo e há mais espaço em cima. Nunca sai da tela. */
export function posicaoDaLista(botao: { top: number; bottom: number; left: number; right: number }, { largura, altura, alinhar }: Medidas, janela: { innerWidth: number; innerHeight: number }): CSSProperties {
  const desejada = alinhar === 'direita' ? botao.right - largura : botao.left
  const left = Math.max(FOLGA, Math.min(desejada, janela.innerWidth - largura - FOLGA))
  const embaixo = janela.innerHeight - botao.bottom - 2 * FOLGA
  const emCima = botao.top - 2 * FOLGA
  const lado = embaixo >= altura || embaixo >= emCima ? { top: botao.bottom + FOLGA, maxHeight: Math.min(altura, embaixo) } : { bottom: janela.innerHeight - botao.top + FOLGA, maxHeight: Math.min(altura, emCima) }
  return { position: 'fixed', inset: 'auto', width: largura, left, ...lado }
}

/**
 * No celular, a lista com busca ocupa a área visível acima do teclado: o iPhone não encolhe a janela quando o teclado abre,
 * só a parte visível (`visualViewport`), e uma lista presa à janela ficava escondida atrás dele.
 */
export function areaVisivel(janela: { innerHeight: number }, visivel?: { height: number; offsetTop: number } | null): CSSProperties {
  return visivel
    ? { position: 'fixed', inset: 'auto', left: 0, top: visivel.offsetTop, width: '100%', height: visivel.height }
    : { position: 'fixed', inset: 'auto', left: 0, top: 0, width: '100%', height: janela.innerHeight }
}

type Opcoes = {
  aberto: boolean
  aoFechar: () => void
  altura: number
  alinhar?: Medidas['alinhar']
  /** Sem ela, a lista tem a largura do botão. */
  largura?: number
  /** Ocupa a tela, em vez de ficar presa ao botão. */
  cobreATela?: boolean
}

/** Põe a lista na camada do topo (popover), por cima do diálogo e fora da rolagem dele, e a fecha no toque fora. */
export function useListaFlutuante({ aberto, aoFechar, altura, largura, alinhar = 'esquerda', cobreATela = false }: Opcoes) {
  const caixa = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const painel = useRef<HTMLDivElement>(null)
  const [posicao, setPosicao] = useState<CSSProperties>({})

  useLayoutEffect(() => {
    if (!aberto) return
    const posicionar = () => {
      if (cobreATela) return setPosicao(areaVisivel(window, window.visualViewport))
      if (!botao.current) return
      const medida = botao.current.getBoundingClientRect()
      setPosicao(posicaoDaLista(medida, { largura: largura ?? Math.max(medida.width, 176), altura, alinhar }, window))
    }
    posicionar()
    const atual = painel.current
    // Sem a API de popover (navegador antigo), a lista fica fixa no lugar, por baixo do diálogo.
    if (temPopover && atual && !atual.matches(':popover-open')) atual.showPopover()
    window.addEventListener('resize', posicionar)
    window.addEventListener('scroll', posicionar, true)
    window.visualViewport?.addEventListener('resize', posicionar)
    window.visualViewport?.addEventListener('scroll', posicionar)
    return () => {
      window.removeEventListener('resize', posicionar)
      window.removeEventListener('scroll', posicionar, true)
      window.visualViewport?.removeEventListener('resize', posicionar)
      window.visualViewport?.removeEventListener('scroll', posicionar)
    }
  }, [aberto, altura, largura, alinhar, cobreATela])

  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => {
      if (!caixa.current?.contains(e.target as Node)) aoFechar()
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [aberto, aoFechar])

  return { caixa, botao, painel, posicao }
}
