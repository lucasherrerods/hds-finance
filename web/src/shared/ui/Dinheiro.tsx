const COM_CENTAVOS = /^(.*R\$.*)(,\d{2})$/

/** O valor já formatado, com os centavos menores e mais claros. Só nos números grandes: em lista e tabela, vai inteiro. */
export function Dinheiro({ children }: { children: string }) {
  const [, inteiro, centavos] = COM_CENTAVOS.exec(children) ?? []
  if (!centavos) return children
  return (
    <span className="whitespace-nowrap">
      {inteiro}
      <span className="text-[0.6em] font-semibold tracking-normal opacity-60">{centavos}</span>
    </span>
  )
}
