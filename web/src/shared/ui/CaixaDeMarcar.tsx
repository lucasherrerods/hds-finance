import { Check } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  marcada: boolean;
  aoMudar: (marcada: boolean) => void;
  children?: ReactNode;
  /** Sem texto ao lado, o nome que o leitor de tela fala. */
  rotulo?: string;
  /** Para listas em que o texto tem mais de uma linha: a caixa fica no alto. */
  alinharNoTopo?: boolean;
  className?: string;
};

/**
 * A caixa de marcar de todo o site, no desenho do shadcn: cantos levemente arredondados, borda,
 * e a cor primária com o visto quando marcada. Por baixo é o input nativo, que o teclado e o leitor de tela já entendem.
 */
export function CaixaDeMarcar({
  marcada,
  aoMudar,
  children,
  rotulo,
  alinharNoTopo = false,
  className = "",
}: Props) {
  return (
    <label
      className={`flex cursor-pointer gap-3 ${alinharNoTopo ? "items-start" : "items-center"} ${className}`}
    >
      <span
        className={`relative grid size-4 shrink-0 place-items-center ${alinharNoTopo ? "mt-1" : ""}`}
      >
        <input
          type="checkbox"
          checked={marcada}
          onChange={(e) => aoMudar(e.target.checked)}
          aria-label={rotulo}
          className="peer size-4 cursor-pointer appearance-none rounded-[4px] border border-borda bg-fundo transition-colors outline-none checked:border-primaria checked:bg-primaria hover:border-primaria/60 focus-visible:ring-[3px] focus-visible:ring-primaria/30"
        />
        <Check
          aria-hidden
          strokeWidth={3}
          className="pointer-events-none absolute size-3 text-primaria-texto opacity-0 transition-opacity peer-checked:opacity-100"
        />
      </span>
      {children && (
        <span className="min-w-0 flex-1 leading-snug">{children}</span>
      )}
    </label>
  );
}
