const CHAVE = 'hds-finance:contas-escondidas'

/** Quais contas a pessoa tirou do saldo da visão geral. Preferência deste navegador, como o tema: só nomes de banco. */
export function lerContasEscondidas(): string[] {
  try {
    const valor = JSON.parse(localStorage.getItem(CHAVE) ?? '[]')
    return Array.isArray(valor) ? valor.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

export function salvarContasEscondidas(bancos: string[]): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(bancos))
  } catch {
    // Sem armazenamento: a escolha vale só nesta visita.
  }
}
