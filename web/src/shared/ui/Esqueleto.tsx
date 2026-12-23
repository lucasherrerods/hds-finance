type Props = { className?: string }

/** Um bloco cinza com brilho, no lugar de algo que ainda está chegando. */
export function Esqueleto({ className = '' }: Props) {
  return <span aria-hidden className={`esqueleto block ${className.includes('rounded') ? '' : 'rounded-xl'} ${className}`} />
}
