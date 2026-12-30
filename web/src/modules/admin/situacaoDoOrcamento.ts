import type { Orcamento } from './api'

type Situacao = Orcamento['situacao']

export const rotuloDaSituacao: Record<Situacao, string> = { Tranquilo: 'Dentro do limite', Atencao: 'Atenção', Estourou: 'Estourou' }
export const tomDaSituacao = { Tranquilo: 'neutro', Atencao: 'atencao', Estourou: 'ruim' } as const satisfies Record<Situacao, string>
export const corDaSituacao: Record<Situacao, { barra: string; arco: string }> = {
  Tranquilo: { barra: 'bg-primaria', arco: 'text-primaria' },
  Atencao: { barra: 'bg-atencao', arco: 'text-atencao' },
  Estourou: { barra: 'bg-saida', arco: 'text-saida' },
}
