import { motion } from 'motion/react'

type Props = {
  /** De 0 a 1; abaixo de 2% a barra ainda aparece, para não sumir. */
  fracao: number
  /** Classe de fundo da parte cheia: `bg-entrada`, `bg-saida`, `bg-primaria` ou `bg-current` com uma cor de texto. */
  cor?: string
  atraso?: number
  /** Anima só quando entra na tela, para as listas longas. */
  aoAparecer?: boolean
  /** Cor em CSS (`var(--color-grafico-1)`), para quando a cor vem de uma série. Vence `cor`. */
  corDaSerie?: string
}

/** Em %: abaixo de 2% ainda aparece, e nunca passa de 100%. */
export const larguraDa = (fracao: number) => `${Math.min(Math.max(fracao * 100, 2), 100)}%`

/** A barra fina de progresso de todos os gráficos: fundo da página e a parte cheia crescendo da esquerda. */
export function Barra({ fracao, cor = 'bg-primaria', atraso = 0, aoAparecer = false, corDaSerie }: Props) {
  const largura = { width: larguraDa(fracao) }
  return (
    <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-fundo">
      <motion.span
        className={`block h-full rounded-full ${corDaSerie ? '' : cor}`}
        style={corDaSerie ? { backgroundColor: corDaSerie } : undefined}
        initial={{ width: 0 }}
        {...(aoAparecer ? { whileInView: largura, viewport: { once: true } } : { animate: largura })}
        transition={{ duration: 0.6, delay: atraso, ease: [0.22, 1, 0.36, 1] }}
      />
    </span>
  )
}
