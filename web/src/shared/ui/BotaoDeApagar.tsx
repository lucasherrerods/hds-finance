import { Trash2 } from 'lucide-react'

type Props = {
  /** O que será apagado, para o leitor de tela: "Apagar outubro de 2026". */
  rotulo: string
  aoClicar: () => void
  desativado?: boolean
  /** Dentro de linha de tabela ou de lista. */
  compacto?: boolean
}

/** O único botão de apagar do site: a lixeira e a palavra "Apagar". */
export function BotaoDeApagar({ rotulo, aoClicar, desativado, compacto = false }: Props) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      title={rotulo}
      disabled={desativado}
      onClick={aoClicar}
      className={`flex w-fit shrink-0 items-center gap-2 rounded-full border border-borda text-sm transition-colors hover:border-saida hover:text-saida disabled:opacity-50 ${compacto ? 'px-3 py-1' : 'px-4 py-2'}`}
    >
      <Trash2 aria-hidden className="size-4 opacity-70" />
      Apagar
    </button>
  )
}
