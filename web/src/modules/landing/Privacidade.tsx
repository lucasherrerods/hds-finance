import { EyeOff, KeyRound, Trash2, type LucideIcon } from 'lucide-react'
import { Secao } from './Secao'

const garantias: { icone: LucideIcon; titulo: string; texto: string }[] = [
  {
    icone: Trash2,
    titulo: 'Lido e esquecido',
    texto: 'O extrato passa pela memória do servidor e some quando o resumo chega. Nada de banco de dados, cache ou arquivo temporário.',
  },
  {
    icone: EyeOff,
    titulo: 'Logs limpos',
    texto: 'O servidor registra só que houve um envio. Valores, descrições e trechos do arquivo nunca entram.',
  },
  {
    icone: KeyRound,
    titulo: 'Sua senha é sua',
    texto: 'Você manda o arquivo que o próprio banco te dá. Login e senha do banco ficam com você.',
  },
]

export function Privacidade() {
  return (
    <Secao id="privacidade" titulo="Privacidade" descricao="Três promessas sobre o seu extrato.">
      <ul className="grid gap-8 md:grid-cols-3">
        {garantias.map((g) => (
          <li key={g.titulo} className="flex flex-col gap-2">
            <g.icone aria-hidden className="mb-2 size-5 text-primaria opacity-70" />
            <h3 className="text-lg font-semibold tracking-tight">{g.titulo}</h3>
            <p className="max-w-[40ch] leading-relaxed text-texto-suave">{g.texto}</p>
          </li>
        ))}
      </ul>
    </Secao>
  )
}
