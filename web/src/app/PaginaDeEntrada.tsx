import { Download, FileText, History, ShieldCheck, Wallet } from 'lucide-react'
import { motion } from 'motion/react'
import { Link, useSearchParams } from 'react-router'
import { enderecoDeEntrar } from '../modules/admin'
import { MesDeExemplo } from '../modules/landing'

const suave = [0.22, 1, 0.36, 1] as const

/** Cada bloco sobe e aparece um pouco depois do anterior; com "reduzir movimento", tudo aparece direto. */
const aparecer = (atraso: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay: atraso, ease: suave },
})

const vantagens = [
  { icone: History, texto: 'O histórico cresce a cada extrato que você inclui.' },
  { icone: FileText, texto: 'Fechamento do mês em PDF, com gráficos e categorias.' },
  { icone: Download, texto: 'Você baixa ou apaga tudo quando quiser.' },
]

/**
 * Entrada da conta, em duas metades: o login à esquerda e, no computador, o produto à direita.
 * O botão é um link comum: o navegador vai até a api, que manda para o Google
 * e volta ao painel com a sessão num cookie que o JavaScript não lê.
 */
export function PaginaDeEntrada() {
  const [parametros] = useSearchParams()
  const falhou = parametros.has('erro')

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-12 px-6 py-8 sm:px-12 lg:px-16">
        <motion.div {...aparecer(0)}>
          <Link to="/" className="flex w-fit items-center gap-2 text-lg font-semibold tracking-tight">
            <Wallet aria-hidden className="size-5 text-primaria" />
            hds finance
          </Link>
        </motion.div>

        <div className="flex flex-1 flex-col justify-center">
          <div className="flex w-full max-w-sm flex-col gap-8">
            <motion.div {...aparecer(0.08)} className="flex flex-col gap-4">
              <h1 className="text-4xl leading-[1.1] font-bold tracking-[-0.03em]">Entre na sua conta</h1>
              <p className="text-lg text-texto-suave">Conecte-se com o Google para guardar os seus extratos e ver o histórico crescer a cada mês.</p>
            </motion.div>
            <motion.div {...aparecer(0.16)} className="flex flex-col gap-4">
              <motion.a
                href={enderecoDeEntrar()}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                className="flex items-center justify-center gap-3 rounded-full bg-texto px-6 py-3 font-semibold text-fundo"
              >
                <LogoDoGoogle />
                Entrar com o Google
              </motion.a>
              {falhou && (
                <motion.p role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-saida">
                  Não foi possível entrar. Tente de novo.
                </motion.p>
              )}
              <Link to="/testar" className="text-sm text-texto-suave transition-colors hover:text-texto">
                Só quer testar? <span className="font-medium text-primaria underline underline-offset-4">Use sem conta</span>, nada é guardado.
              </Link>
            </motion.div>
          </div>
        </div>

        <motion.p {...aparecer(0.24)} className="flex max-w-sm items-start gap-3 text-sm text-texto-suave">
          <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-primaria opacity-70" />
          <span>
            Do Google, usamos só o seu nome, e-mail e foto. Veja a nossa{' '}
            <Link to="/privacidade" className="font-medium text-primaria underline underline-offset-4">
              política de privacidade
            </Link>
            .
          </span>
        </motion.p>
      </div>

      {/* Só no computador: no celular, a entrada vem sozinha. */}
      <aside
        aria-label="O que a conta faz"
        className="relative isolate hidden flex-col justify-center gap-12 overflow-hidden border-l border-borda bg-superficie px-16 py-12 lg:flex"
      >
        <motion.div
          aria-hidden
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 0.8, scale: 1 }}
          transition={{ duration: 1.2, ease: suave }}
          className="pointer-events-none absolute -top-32 left-1/2 -z-10 size-[36rem] -translate-x-1/2 rounded-full bg-brilho blur-[120px]"
        />
        <motion.div {...aparecer(0.2)} className="mx-auto w-full max-w-md">
          <MesDeExemplo />
        </motion.div>
        <ul className="mx-auto flex w-full max-w-md flex-col gap-4">
          {vantagens.map(({ icone: Icone, texto }, i) => (
            <motion.li key={texto} {...aparecer(0.32 + i * 0.08)} className="flex items-center gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-primaria/30 bg-primaria-suave text-primaria">
                <Icone aria-hidden className="size-5" />
              </span>
              <span className="text-texto-suave">{texto}</span>
            </motion.li>
          ))}
        </ul>
      </aside>
    </div>
  )
}

/** O "G" oficial, desenhado aqui: o site não carrega nada de fora. */
function LogoDoGoogle() {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="size-5 shrink-0">
      <path
        fill="var(--color-google-vermelho)"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="var(--color-google-azul)"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="var(--color-google-amarelo)"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="var(--color-google-verde)"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  )
}
