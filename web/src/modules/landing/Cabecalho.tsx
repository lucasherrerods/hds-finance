import { Wallet } from 'lucide-react'
import { Link } from 'react-router'
import { BotaoDeTema } from '../../shared'

const secoes = [
  { href: '/#como-usar', rotulo: 'Como funciona' },
  { href: '/#privacidade', rotulo: 'Privacidade' },
  { href: '/#duvidas', rotulo: 'Dúvidas' },
]

export function Cabecalho() {
  return (
    <header className="sticky top-0 z-10 bg-fundo/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
        <Link to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <Wallet aria-hidden className="size-5 text-primaria" />
          hds finance
        </Link>

        <nav aria-label="Seções" className="hidden items-center gap-8 md:flex">
          {secoes.map((secao) => (
            <Link key={secao.href} to={secao.href} className="text-texto-suave transition-colors hover:text-texto">
              {secao.rotulo}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <BotaoDeTema />
          <Link
            to="/testar"
            className="rounded-full bg-primaria px-4 py-2 font-semibold text-primaria-texto transition-transform hover:-translate-y-0.5"
          >
            Testar agora
          </Link>
          <Link to="/admin/entrar" className="rounded-full px-4 py-2 font-medium text-texto-suave transition-colors hover:text-texto">
            Entrar
          </Link>
        </div>
      </div>
    </header>
  )
}
