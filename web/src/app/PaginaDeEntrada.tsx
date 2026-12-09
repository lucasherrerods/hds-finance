import { LogIn, Wallet } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { enderecoDeEntrar } from '../modules/admin'

/**
 * Entrada da conta. O botão é um link comum: o navegador vai até a api, que manda para o Google
 * e volta ao painel com a sessão num cookie que o JavaScript não lê.
 */
export function PaginaDeEntrada() {
  const [parametros] = useSearchParams()
  const falhou = parametros.has('erro')

  return (
    <div className="relative isolate flex min-h-svh flex-col items-center justify-center px-4">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto h-[28rem] max-w-3xl rounded-full bg-brilho opacity-60 blur-[120px]"
      />
      <Link to="/" className="mb-8 flex items-center gap-2 text-lg font-semibold tracking-tight">
        <Wallet aria-hidden className="size-5 text-primaria" />
        hds finance
      </Link>
      <div className="flex w-full max-w-sm flex-col gap-4 rounded-3xl border border-borda bg-superficie/80 p-8 backdrop-blur-xl">
        <span className="grid size-12 place-items-center rounded-2xl border border-primaria/30 bg-primaria-suave text-primaria">
          <LogIn aria-hidden className="size-5" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight">Entre na sua conta</h1>
        <p className="text-texto-suave">
          Com a conta, os seus extratos ficam guardados e o histórico cresce a cada mês. Do Google, usamos só o seu nome, e-mail e foto.
        </p>
        <a
          href={enderecoDeEntrar()}
          className="flex items-center justify-center gap-2 rounded-full bg-primaria px-6 py-3 font-semibold text-primaria-texto transition-transform hover:-translate-y-0.5"
        >
          Entrar com o Google
        </a>
        {falhou && (
          <p role="alert" className="text-saida">
            Não foi possível entrar. Tente de novo.
          </p>
        )}
        <p className="text-sm text-texto-suave">
          Só quer testar?{' '}
          <Link to="/testar" className="font-medium text-primaria underline underline-offset-4">
            Use sem conta
          </Link>
          : nada é guardado.{' '}
          <Link to="/privacidade" className="font-medium text-primaria underline underline-offset-4">
            Privacidade
          </Link>
        </p>
      </div>
    </div>
  )
}
