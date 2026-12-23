import { Marca } from './Marca'

/** A assinatura do site, igual no rodapé do site e no do painel. */
export function MarcaDoRodape() {
  return (
    <span className="flex items-center gap-3">
      <Marca className="size-11 text-texto" />
      <span className="flex flex-col text-left">
        <span className="font-semibold tracking-tight text-texto">Cada centavo no seu lugar</span>
        <span className="text-sm text-texto-suave">© {new Date().getFullYear()} hds finance</span>
      </span>
    </span>
  )
}
