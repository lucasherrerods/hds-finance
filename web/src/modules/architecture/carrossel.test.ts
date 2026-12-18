import { describe, expect, it } from "vitest";
import { camadaVizinha, posicaoNaOrbita } from "./carrossel";

describe("camadaVizinha", () => {
  it("anda para os dois lados e dá a volta nas pontas", () => {
    expect(camadaVizinha(1, 1, 4)).toBe(2);
    expect(camadaVizinha(3, 1, 4)).toBe(0);
    expect(camadaVizinha(0, -1, 4)).toBe(3);
  });
});

describe("posicaoNaOrbita", () => {
  it("reparte as peças entre duas órbitas, espalhadas pela volta", () => {
    const posicoes = [0, 1, 2, 3].map((i) => posicaoNaOrbita(i, 4));
    expect(posicoes.map((p) => p.orbita)).toEqual([0, 1, 0, 1]);
    expect(new Set(posicoes.map((p) => p.angulo)).size).toBe(4);
  });

  it("uma peça só fica na órbita de dentro", () => {
    expect(posicaoNaOrbita(0, 1).orbita).toBe(0);
  });
});
