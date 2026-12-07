import { BarChart3, Download, Upload, type LucideIcon } from 'lucide-react'
import { Secao } from './Secao'

const passos: { icone: LucideIcon; titulo: string; texto: string }[] = [
  { icone: Download, titulo: 'Exporta', texto: 'No app do Inter ou do Nubank, escolhe o período e exporta o extrato da conta.' },
  { icone: Upload, titulo: 'Envia', texto: 'Solta o arquivo aqui. Ele é lido na hora e esquecido logo depois.' },
  { icone: BarChart3, titulo: 'Confere', texto: 'Quanto entrou, quanto saiu, quanto sobrou e onde foi parar o resto.' },
]

export function ComoUsar() {
  return (
    <Secao id="como-usar" titulo="Como funciona" descricao="Três passos, um minuto.">
      <ol className="grid gap-4 md:grid-cols-3">
        {passos.map((passo, indice) => (
          <li key={passo.titulo} className="flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-6">
            <span className="flex items-center justify-between">
              <span className="grid size-10 place-items-center rounded-xl bg-primaria-suave text-primaria">
                <passo.icone aria-hidden className="size-5" />
              </span>
              <span aria-hidden className="text-sm text-texto-suave tabular-nums">
                {indice + 1}/3
              </span>
            </span>
            <h3 className="text-xl font-semibold tracking-tight">{passo.titulo}</h3>
            <p className="leading-relaxed text-texto-suave">{passo.texto}</p>
          </li>
        ))}
      </ol>
    </Secao>
  )
}
