export type NomeDoBanco = 'Inter' | 'Nubank' | 'Itau' | 'BancoDoBrasil' | 'Santander'

/** Como o banco aparece escrito: a api manda o nome do enum. */
export const nomesDosBancos: Record<NomeDoBanco, string> = {
  Inter: 'Inter',
  Nubank: 'Nubank',
  Itau: 'Itaú',
  BancoDoBrasil: 'Banco do Brasil',
  Santander: 'Santander',
}

export const nomeDoBanco = (banco: string) => nomesDosBancos[banco as NomeDoBanco] ?? banco

const selos = {
  Inter: { texto: 'inter', cores: 'bg-inter text-inter-texto' },
  Nubank: { texto: 'nu', cores: 'bg-nubank text-nubank-texto' },
  Itau: { texto: 'itaú', cores: 'bg-itau text-itau-texto' },
  BancoDoBrasil: { texto: 'bb', cores: 'bg-bancodobrasil text-bancodobrasil-texto' },
  Santander: { texto: 'sant', cores: 'bg-santander text-santander-texto' },
}

/** Selo com o nome do banco, só para identificar a conta. Não é a logo oficial. */
export function IconeDoBanco({ banco, pequeno = false }: { banco: NomeDoBanco; pequeno?: boolean }) {
  const { texto, cores } = selos[banco]
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center font-bold tracking-tight ${cores} ${pequeno ? 'size-6 rounded-md text-[8px]' : 'size-12 rounded-xl text-sm'}`}
    >
      {texto}
    </span>
  )
}
