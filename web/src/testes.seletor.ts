import { fireEvent, screen, within } from '@testing-library/react'

/** Abre a lista de escolha e clica na opção, como a pessoa faria. */
export function escolherNoSeletor(campo: string, opcao: string) {
  fireEvent.click(screen.getByRole('combobox', { name: campo }))
  fireEvent.click(within(screen.getByRole('listbox', { name: campo })).getByRole('option', { name: opcao }))
}
