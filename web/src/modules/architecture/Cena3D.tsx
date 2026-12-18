import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useEffect, useRef } from "react";
import { useTelaPequena } from "../../shared";
import { alturaDoAndar, inclinacaoLimitada, posicoesNoAnel } from "./cena";
import { camadas, pecas, type Modo, type Peca } from "./pecas";

type Props = { modo: Modo; escolhida: Peca; aoEscolher: (peca: Peca) => void };

const RAIO_DO_ANDAR = 270;
const VOLTA_INTEIRA = 60;

/**
 * Os quatro andares do hexágono em CSS 3D, sem biblioteca: arraste para girar.
 * As peças sempre ficam de frente para quem olha, e as que não entram no modo descem e apagam.
 */
export function Cena3D({ modo, escolhida, aoEscolher }: Props) {
  const reduzir = useReducedMotion();
  const pequena = useTelaPequena();
  const giro = useMotionValue(-20);
  const inclinacao = useMotionValue(66);
  const arrastando = useRef<{ x: number; y: number } | null>(null);
  const escala = pequena ? 0.5 : 0.82;
  // No celular os andares ficam mais perto, para caber na altura sem encolher demais o texto.
  const afastamento = pequena ? 0.55 : 1;

  // Gira sozinha devagar, até a pessoa pegar a cena. Com "reduzir movimento", fica parada.
  useEffect(() => {
    if (reduzir) return;
    const controle = animate(giro, giro.get() + 360, {
      duration: VOLTA_INTEIRA,
      ease: "linear",
      repeat: Infinity,
    });
    return () => controle.stop();
  }, [giro, reduzir]);

  const cena = useTransform(
    [inclinacao, giro],
    ([x, z]) => `rotateX(${x}deg) rotateZ(${z}deg) scale(${escala})`,
  );
  const deFrente = useTransform(
    [inclinacao, giro],
    ([x, z]) => `rotateZ(${-(z as number)}deg) rotateX(${-(x as number)}deg)`,
  );

  return (
    <div className="flex flex-col gap-2">
      <div
        className="relative h-[34rem] cursor-grab touch-pan-y overflow-hidden rounded-2xl border border-borda bg-superficie select-none active:cursor-grabbing sm:h-[52rem]"
        style={{ perspective: 1400 }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          giro.stop();
          arrastando.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!arrastando.current) return;
          giro.set(giro.get() + (e.clientX - arrastando.current.x) * 0.4);
          inclinacao.set(
            inclinacaoLimitada(
              inclinacao.get() - (e.clientY - arrastando.current.y) * 0.3,
            ),
          );
          arrastando.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => (arrastando.current = null)}
        onPointerCancel={() => (arrastando.current = null)}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-brilho opacity-60"
        />

        <motion.div
          className="absolute top-1/2 left-1/2 size-0"
          style={{ transformStyle: "preserve-3d", transform: cena }}
        >
          <span
            aria-hidden
            className="absolute w-0.5 bg-gradient-to-b from-primaria/0 via-primaria/50 to-primaria/0"
            style={{
              height: 760,
              left: -1,
              top: -380,
              transform: "rotateX(90deg)",
              transformOrigin: "center",
            }}
          />
          {camadas.map((c) => (
            <Andar
              key={c.camada}
              afastamento={afastamento}
              camada={c.camada}
              titulo={c.titulo}
              modo={modo}
              escolhida={escolhida}
              aoEscolher={aoEscolher}
              deFrente={deFrente}
            />
          ))}
        </motion.div>
      </div>
      <p className="text-sm text-texto-suave">
        Arraste para girar · toque numa peça
      </p>
    </div>
  );
}

type AndarProps = {
  afastamento: number;
  camada: Peca["camada"];
  titulo: string;
  modo: Modo;
  escolhida: Peca;
  aoEscolher: (peca: Peca) => void;
  deFrente: MotionValue<string>;
};

function Andar({
  afastamento,
  camada,
  titulo,
  modo,
  escolhida,
  aoEscolher,
  deFrente,
}: AndarProps) {
  const doAndar = pecas.filter((p) => p.camada === camada);
  const raio = camada === "nucleo" ? 110 : RAIO_DO_ANDAR * 0.78;
  const posicoes = posicoesNoAnel(doAndar.length, raio);
  const centro = camada === "nucleo";

  return (
    <div
      className="absolute"
      style={{
        transformStyle: "preserve-3d",
        transform: `translateZ(${alturaDoAndar[camada] * afastamento}px)`,
      }}
    >
      <span
        aria-hidden
        className={`absolute border ${centro ? "border-primaria/60 bg-primaria/15" : "border-borda bg-fundo/50"}`}
        style={{
          width: RAIO_DO_ANDAR * 2,
          height: RAIO_DO_ANDAR * 2,
          left: -RAIO_DO_ANDAR,
          top: -RAIO_DO_ANDAR,
          clipPath:
            "polygon(25% 3%, 75% 3%, 100% 50%, 75% 97%, 25% 97%, 0 50%)",
        }}
      />
      <motion.span
        aria-hidden
        className="absolute text-xs font-medium tracking-wider whitespace-nowrap text-texto-suave uppercase"
        style={{
          left: RAIO_DO_ANDAR * 0.78,
          top: -8,
          transform: deFrente,
          transformOrigin: "left center",
        }}
      >
        {titulo}
      </motion.span>
      {doAndar.map((p, i) => {
        const ativa = p.modos.includes(modo);
        const marcada = escolhida.nome === p.nome;
        return (
          <div
            key={p.nome}
            className="absolute"
            style={{
              transformStyle: "preserve-3d",
              transform: `translate3d(${posicoes[i].x}px, ${posicoes[i].y}px, 0)`,
            }}
          >
            <motion.div
              style={{ transform: deFrente, transformStyle: "preserve-3d" }}
            >
              <motion.button
                type="button"
                aria-pressed={marcada}
                aria-label={ativa ? p.nome : `${p.nome} (não entra neste modo)`}
                onClick={() => aoEscolher(p)}
                animate={{
                  opacity: ativa ? 1 : 0.28,
                  y: ativa ? 0 : 24,
                  scale: marcada ? 1.1 : 1,
                }}
                transition={{ type: "spring", stiffness: 260, damping: 24 }}
                className={`-translate-x-1/2 -translate-y-1/2 rounded-xl border px-4 py-2 text-base font-medium whitespace-nowrap transition-colors ${
                  marcada
                    ? "border-primaria bg-primaria text-primaria-texto"
                    : centro
                      ? "border-primaria/50 bg-primaria-suave text-primaria"
                      : "border-borda bg-superficie text-texto hover:border-primaria"
                } ${ativa ? "" : "line-through"}`}
              >
                {p.nome}
              </motion.button>
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}
