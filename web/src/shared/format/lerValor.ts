/** "1.500,50", "1500,5" ou "1500.50" viram número; o que não é valor vira NaN. */
export function lerValor(texto: string): number {
  const limpo = texto.replace(/R\$|\s/g, '')
  if (!/^\d[\d.,]*$/.test(limpo)) return NaN
  // Ponto só separa milhar quando vem com três dígitos: "1.500" é mil e quinhentos, "15.5" é quinze e meio.
  const pontoDeMilhar = limpo.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(limpo)
  return Number((pontoDeMilhar ? limpo.replace(/\./g, '') : limpo).replace(',', '.'))
}

/** O contrário, para preencher um campo: 1500.5 vira "1500,5". */
export const valorParaCampo = (valor: number | null | undefined) => (valor == null ? '' : String(valor).replace('.', ','))
