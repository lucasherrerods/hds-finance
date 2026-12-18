/**
 * A logo HDS como máscara: a cor vem do texto em volta (`text-primaria` no cabeçalho, `text-texto` no resto),
 * então ela segue o tema sem uma imagem por cor.
 */
export function Logo({ className = 'size-6' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{ maskImage: 'url(/logo.png)', WebkitMaskImage: 'url(/logo.png)', maskSize: 'contain', WebkitMaskSize: 'contain', maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat', maskPosition: 'center' }}
    />
  )
}
