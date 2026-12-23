import { Link } from "react-router";
import { BotaoDeTema, Marca } from "../../shared";

const secoes = [
  { href: "/#como-usar", rotulo: "Como funciona" },
  { href: "/#privacidade", rotulo: "Privacidade" },
  { href: "/#duvidas", rotulo: "Dúvidas" },
  { href: "/arquitetura", rotulo: "Arquitetura" },
];

export function Cabecalho() {
  return (
    <header className="sticky top-0 z-10 bg-fundo/80 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[86rem] items-center justify-between gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4">
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2 text-lg font-semibold tracking-tight whitespace-nowrap"
        >
          <Marca className="size-11 text-primaria" />
          hds finance
        </Link>

        <nav aria-label="Seções" className="hidden items-center gap-8 md:flex">
          {secoes.map((secao) => (
            <Link
              key={secao.href}
              to={secao.href}
              className="text-texto-suave transition-colors hover:text-texto"
            >
              {secao.rotulo}
            </Link>
          ))}
        </nav>

        {/* No celular, tudo numa linha só: botões menores e sem quebrar o texto. */}
        <div className="flex items-center gap-1 text-sm whitespace-nowrap sm:gap-2 sm:text-base">
          <BotaoDeTema />
          <Link
            to="/testar"
            aria-label="Testar agora"
            className="rounded-full bg-primaria px-3 py-2 font-semibold sm:px-4 text-primaria-texto transition-transform hover:-translate-y-0.5"
          >
            Testar<span className="hidden sm:inline"> agora</span>
          </Link>
          <Link
            to="/entrar"
            className="rounded-full px-2 py-2 font-medium text-texto-suave sm:px-4 transition-colors hover:text-texto"
          >
            Entrar
          </Link>
        </div>
      </div>
    </header>
  );
}
