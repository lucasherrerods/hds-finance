import { Link } from "react-router";
import { ENDERECO_DO_CODIGO, IconeGithub, IconeLinkedin, MarcaDoRodape } from "../../shared";

const links = [
  {
    href: ENDERECO_DO_CODIGO,
    rotulo: "GitHub",
    Icone: IconeGithub,
  },
  {
    href: "https://www.linkedin.com/in/lucasherrero/",
    rotulo: "LinkedIn",
    Icone: IconeLinkedin,
  },
];

export function Rodape() {
  return (
    <footer className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-6 py-12 text-texto-suave sm:flex-row">
      <MarcaDoRodape />
      <nav aria-label="Rodapé" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
        <Link to="/privacidade" className="transition-colors hover:text-texto">
          Política de Privacidade
        </Link>
        {links.map(({ href, rotulo, Icone }) => (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 transition-colors hover:text-texto"
          >
            <Icone className="size-5 opacity-80" />
            {rotulo}
          </a>
        ))}
      </nav>
    </footer>
  );
}
