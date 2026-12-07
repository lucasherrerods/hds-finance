import { ComoUsar, Duvidas, Inicio, Privacidade } from '../modules/landing'

export function PaginaInicial() {
  return (
    <>
      <Inicio />
      <ComoUsar />
      <Privacidade />
      <Duvidas />
    </>
  )
}
