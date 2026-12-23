import type { SaidasPorMeio } from '../import'

export type ParteDasSaidas = { rotulo: string; valor: number }

/** Vazia quando tudo saiu da conta: aí a divisão não diz nada. */
export function partesDasSaidas(porMeio: SaidasPorMeio | undefined): ParteDasSaidas[] {
  if (!porMeio || (porMeio.noCartao === 0 && porMeio.aConfirmar === 0)) return []
  return [
    { rotulo: 'direto na conta', valor: porMeio.naConta },
    { rotulo: 'em compras no cartão', valor: porMeio.noCartao },
    { rotulo: 'a confirmar', valor: porMeio.aConfirmar },
  ].filter((p) => p.valor !== 0)
}
