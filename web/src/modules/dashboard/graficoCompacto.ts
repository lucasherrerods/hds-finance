import { useTelaPequena } from '../../shared'

/** No celular, 12 barras duplas ficam finas demais para tocar. */
export const MESES_NO_CELULAR = 6

export const mesesParaATela = <T>(meses: T[], pequena: boolean) => (pequena ? meses.slice(-MESES_NO_CELULAR) : meses)

/** No celular o eixo dos valores some (o toque na barra mostra o valor) e o gráfico ganha a largura toda. */
export function useGraficoCompacto() {
  const pequena = useTelaPequena()
  return {
    pequena,
    eixoY: pequena ? { hide: true, width: 0 } : { width: 72 },
    margem: { top: 8, right: pequena ? 0 : 8, left: pequena ? 0 : 8, bottom: 0 },
  }
}
