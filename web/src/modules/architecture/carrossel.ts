/** O índice da camada ao lado, dando a volta nas pontas. */
export function camadaVizinha(atual: number, passo: 1 | -1, total: number) {
  return (atual + passo + total) % total;
}

/** Onde a peça fica: alterna entre a órbita de dentro (0) e a de fora (1), com as peças espalhadas pela volta. */
export function posicaoNaOrbita(indice: number, total: number) {
  return {
    orbita: (indice % 2) as 0 | 1,
    angulo: Math.round((360 / total) * indice - 90),
  };
}
