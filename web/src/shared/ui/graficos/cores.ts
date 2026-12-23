/** As cinco cores dos gráficos, em revezamento. O nome sempre vem escrito ao lado: a cor nunca é a única pista. */
export const CORES_DOS_GRAFICOS = [1, 2, 3, 4, 5].map((n) => `var(--color-grafico-${n})`)

/** Para listas em que os cinco maiores têm cor própria: do sexto em diante, um neutro, para nenhuma cor se repetir. */
export const corDoLugar = (indice: number) => CORES_DOS_GRAFICOS[indice] ?? 'var(--color-texto-suave)'

/** O texto que se lê em cima de `corDoLugar`. */
export const textoSobreOLugar = (indice: number) => (indice < CORES_DOS_GRAFICOS.length ? `var(--color-sobre-grafico-${indice + 1})` : 'var(--color-fundo)')

export const corDaSerie = (indice: number) => CORES_DOS_GRAFICOS[indice % CORES_DOS_GRAFICOS.length]
