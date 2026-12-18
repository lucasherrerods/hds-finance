/** As cinco cores dos gráficos, em revezamento. O nome sempre vem escrito ao lado: a cor nunca é a única pista. */
export const CORES_DOS_GRAFICOS = [1, 2, 3, 4, 5].map((n) => `var(--color-grafico-${n})`)

export const corDaSerie = (indice: number) => CORES_DOS_GRAFICOS[indice % CORES_DOS_GRAFICOS.length]
