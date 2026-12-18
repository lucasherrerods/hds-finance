import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { ENDERECO_DO_CODIGO, Revelar } from "../../shared";
import { camadaVizinha, posicaoNaOrbita } from "./carrossel";
import { camadas, pecas, type Modo, type Peca } from "./pecas";

const modos: { modo: Modo; rotulo: string; texto: string }[] = [
  {
    modo: "demonstracao",
    rotulo: "Demonstração",
    texto: "Quem só testa: tudo em memória, nada guardado.",
  },
  {
    modo: "conta",
    rotulo: "Conta",
    texto: "Quem entrou com o Google e escolheu guardar.",
  },
];

/** Cada camada é um planeta com a sua cor da paleta dos gráficos. */
const corDaCamada = [
  "var(--color-grafico-3)",
  "var(--color-grafico-1)",
  "var(--color-grafico-4)",
  "var(--color-grafico-5)",
];

/** Raio das duas órbitas, num palco de 640 px que encolhe junto no celular. */
const RAIOS = [200, 290];

/** A arquitetura hexagonal do projeto, uma camada por vez: o planeta no centro e as peças da camada em órbita. */
export function Arquitetura() {
  const [modo, setModo] = useState<Modo>("demonstracao");
  const [indice, setIndice] = useState(1);
  const camada = camadas[indice];
  const daCamada = pecas.filter((p) => p.camada === camada.camada);
  const [escolhida, setEscolhida] = useState<Peca>(daCamada[0]);
  const ativa = (p: Peca) => p.modos.includes(modo);
  const cor = corDaCamada[indice];

  function irPara(novo: number) {
    setIndice(novo);
    setEscolhida(pecas.find((p) => p.camada === camadas[novo].camada)!);
  }

  const peca = daCamada.includes(escolhida) ? escolhida : daCamada[0];

  return (
    <article className="flex flex-col gap-12 pt-16 pb-24">
      <Revelar className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6">
        <span className="text-sm font-medium tracking-wider text-texto-suave uppercase">
          Por dentro
        </span>
        <h1 className="text-4xl leading-tight font-bold tracking-[-0.03em] sm:text-5xl">
          Arquitetura
        </h1>
        <p className="max-w-[60ch] text-lg text-texto-suave">
          A mesma api serve a demonstração e as contas. O que muda é só qual
          peça atende cada porta, e é por isso que quem só testa não deixa nada
          no servidor.
        </p>
        <div
          role="group"
          aria-label="Modo"
          className="mt-4 flex flex-wrap gap-4"
        >
          {modos.map((m) => (
            <button
              key={m.modo}
              type="button"
              aria-pressed={modo === m.modo}
              onClick={() => setModo(m.modo)}
              className="flex flex-col items-start rounded-2xl border border-borda bg-superficie px-6 py-3 text-left transition-colors hover:border-primaria aria-pressed:border-primaria aria-pressed:bg-primaria-suave"
            >
              <span className="font-semibold">{m.rotulo}</span>
              <span className="text-sm text-texto-suave">{m.texto}</span>
            </button>
          ))}
        </div>
      </Revelar>

      <section
        aria-label="Camadas"
        className="palco-da-arquitetura relative overflow-hidden border-y border-borda bg-superficie"
      >
        <div className="mx-auto flex max-w-7xl justify-end px-6 pt-8">
          <div
            role="group"
            aria-label="Ir para a camada"
            className="flex flex-wrap justify-end gap-2"
          >
            {camadas.map((c, i) => (
              <button
                key={c.camada}
                type="button"
                aria-pressed={i === indice}
                onClick={() => irPara(i)}
                className="rounded-full px-3 py-1.5 text-sm text-texto-suave transition-colors hover:text-texto aria-pressed:bg-primaria-suave aria-pressed:text-texto"
              >
                {c.titulo}
              </button>
            ))}
          </div>
        </div>
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-12 lg:grid-cols-[14rem_1fr_14rem] lg:items-center">
          <div className="flex flex-col gap-8 lg:gap-24">
            <div className="flex flex-col gap-2">
              <span className="text-sm text-texto-suave">
                Camada {indice + 1} de {camadas.length}
              </span>
              <motion.h2
                key={camada.camada}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-3xl font-bold tracking-[-0.03em]"
              >
                {camada.titulo}
              </motion.h2>
              <p className="text-texto-suave">{camada.texto}</p>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm text-texto-suave">Peças</span>
              <span className="text-4xl font-bold tabular-nums">
                {daCamada.length}
              </span>
            </div>
          </div>

          <div className="relative mx-auto aspect-square w-full max-w-[40rem]">
            <div className="absolute top-1/2 left-1/2 pointer-events-none size-[640px] -translate-x-1/2 -translate-y-1/2 scale-[0.52] sm:scale-[0.8] xl:scale-100">
              {RAIOS.map((r) => (
                <div
                  key={r}
                  aria-hidden
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-borda"
                  style={{ width: r * 2, height: r * 2 }}
                />
              ))}

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={camada.camada}
                  aria-hidden
                  initial={{ opacity: 0, scale: 0.6, rotate: -40 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 0.6, rotate: 40 }}
                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute top-1/2 left-1/2 -mt-[110px] -ml-[110px] size-[220px]"
                >
                  <div
                    className="absolute -inset-10 rounded-full opacity-40 blur-3xl"
                    style={{ background: cor }}
                  />
                  <div
                    className="relative size-full overflow-hidden rounded-full"
                    style={{
                      background: `radial-gradient(circle at 32% 28%, color-mix(in oklab, ${cor} 55%, white), ${cor} 45%, color-mix(in oklab, ${cor} 35%, black) 100%)`,
                    }}
                  >
                    <div
                      className="planeta-superficie absolute inset-0 opacity-60 blur-[5px]"
                      style={{
                        backgroundImage: [
                          `repeating-conic-gradient(from 10deg at 28% 62%, color-mix(in oklab, ${cor} 30%, black) 0 9deg, transparent 9deg 22deg, color-mix(in oklab, ${cor} 55%, white) 22deg 27deg, transparent 27deg 40deg)`,
                          `repeating-conic-gradient(from 60deg at 72% 30%, color-mix(in oklab, ${cor} 45%, white) 0 6deg, transparent 6deg 18deg, color-mix(in oklab, ${cor} 25%, black) 18deg 26deg, transparent 26deg 34deg)`,
                        ].join(", "),
                        backgroundSize: "200% 100%",
                      }}
                    />
                    <div
                      className="absolute inset-0 rounded-full"
                      style={{
                        background:
                          "radial-gradient(circle at 70% 75%, transparent 40%, rgb(0 0 0 / 0.45))",
                      }}
                    />
                  </div>
                </motion.div>
              </AnimatePresence>

              <div
                key={camada.camada}
                className="orbita absolute inset-0"
                style={{ ["--volta" as string]: "90s" }}
              >
                {daCamada.map((p, i) => {
                  const { orbita, angulo } = posicaoNaOrbita(
                    i,
                    daCamada.length,
                  );
                  const entra = ativa(p);
                  return (
                    <div
                      key={p.nome}
                      className="absolute top-1/2 left-1/2"
                      style={{
                        transform: `rotate(${angulo}deg) translateX(${RAIOS[orbita]}px) rotate(${-angulo}deg)`,
                      }}
                    >
                      <div
                        className="orbita-contra"
                        style={{ ["--volta" as string]: "90s" }}
                      >
                        <button
                          type="button"
                          aria-label={
                            entra ? p.nome : `${p.nome} (não entra neste modo)`
                          }
                          aria-pressed={p === peca}
                          onClick={() => setEscolhida(p)}
                          className={`pointer-events-auto flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full border bg-fundo p-1.5 text-base sm:pr-4 font-medium whitespace-nowrap transition-[opacity,border-color] hover:border-primaria aria-pressed:border-primaria ${
                            entra
                              ? "border-borda"
                              : "border-dashed border-borda line-through opacity-45"
                          }`}
                        >
                          <span
                            aria-hidden
                            className="size-8 rounded-full sm:size-5"
                            style={{
                              background: cor,
                              boxShadow: `0 0 16px ${cor}`,
                            }}
                          />
                          <span className="hidden sm:inline">{p.nome}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* No celular os nomes não cabem na órbita: ficam aqui, e a órbita mostra só os pontos. */}
          <div
            aria-hidden
            className="flex flex-wrap justify-center gap-2 sm:hidden"
          >
            {daCamada.map((p) => (
              <button
                key={p.nome}
                type="button"
                tabIndex={-1}
                onClick={() => setEscolhida(p)}
                className={`rounded-full border px-3 py-1.5 text-sm ${p === peca ? "border-primaria" : "border-borda"} ${ativa(p) ? "" : "line-through opacity-45"}`}
              >
                {p.nome}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-8 lg:gap-24 lg:text-right">
            <div className="flex flex-col gap-1">
              <span className="text-sm text-texto-suave">Neste modo</span>
              <span className="text-4xl font-bold tabular-nums">
                {daCamada.filter(ativa).length}
                <span className="text-xl text-texto-suave">
                  /{daCamada.length}
                </span>
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm text-texto-suave">Pasta</span>
              <span className="font-mono text-sm break-all">
                {peca.caminho.split("/").slice(2, 3).join("")}
              </span>
            </div>
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 pb-10">
          <button
            type="button"
            aria-label="Camada anterior"
            onClick={() => irPara(camadaVizinha(indice, -1, camadas.length))}
            className="flex items-center gap-2 rounded-full border border-borda px-5 py-2.5 font-medium transition-colors hover:border-primaria"
          >
            <ArrowLeft aria-hidden className="size-4" />
            <span className="hidden sm:inline">Anterior</span>
          </button>
          <button
            type="button"
            aria-label="Próxima camada"
            onClick={() => irPara(camadaVizinha(indice, 1, camadas.length))}
            className="flex items-center gap-2 rounded-full bg-primaria px-5 py-2.5 font-medium text-primaria-texto transition-opacity hover:opacity-90"
          >
            <span className="hidden sm:inline">Próxima</span>
            <ArrowRight aria-hidden className="size-4" />
          </button>
        </div>
      </section>

      <aside
        aria-live="polite"
        className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6"
      >
        <span className="text-sm font-medium tracking-wider text-texto-suave uppercase">
          {camada.titulo}
        </span>
        <h3 className="text-2xl font-bold tracking-[-0.02em] break-words">
          {peca.nome}
        </h3>
        <p>{peca.descricao}</p>
        <p
          className={`text-sm ${ativa(peca) ? "text-entrada" : "text-texto-suave"}`}
        >
          {ativa(peca) ? "Entra neste modo." : "Não entra neste modo."}
        </p>
        <a
          href={`${ENDERECO_DO_CODIGO}/tree/main/${peca.caminho}`}
          target="_blank"
          rel="noreferrer"
          className="flex w-fit items-center gap-2 text-sm font-medium text-primaria hover:underline"
        >
          Ver o código
          <ExternalLink aria-hidden className="size-4 opacity-70" />
        </a>
      </aside>
    </article>
  );
}
