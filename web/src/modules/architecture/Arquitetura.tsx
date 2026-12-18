import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { ENDERECO_DO_CODIGO, Revelar } from '../../shared'
import { camadas, pecas, type Modo, type Peca } from './pecas'
import { Cena3D } from './Cena3D'
import { Transparencia } from './Transparencia'

const modos: { modo: Modo; rotulo: string; texto: string }[] = [
  { modo: 'demonstracao', rotulo: 'Demonstração', texto: 'Quem só testa: tudo em memória, nada guardado.' },
  { modo: 'conta', rotulo: 'Conta', texto: 'Quem entrou com o Google e escolheu guardar.' },
]

/** A arquitetura hexagonal do projeto, para explorar: escolha o modo e clique numa peça. */
export function Arquitetura() {
  const [modo, setModo] = useState<Modo>('demonstracao')
  const [escolhida, setEscolhida] = useState<Peca>(pecas.find((p) => p.camada === 'nucleo')!)
  const ativa = (p: Peca) => p.modos.includes(modo)

  return (
    <article className="mx-auto flex max-w-6xl flex-col gap-12 px-6 pt-16 pb-24">
      <Revelar className="flex flex-col gap-4">
        <span className="text-sm font-medium tracking-wider text-texto-suave uppercase">Por dentro</span>
        <h1 className="text-4xl leading-tight font-bold tracking-[-0.03em] sm:text-5xl">Arquitetura</h1>
        <p className="max-w-[60ch] text-lg text-texto-suave">
          A mesma api serve a demonstração e as contas. O que muda é só qual peça atende cada porta, e é por isso que quem só testa não deixa nada no servidor.
        </p>
      </Revelar>

      <div role="group" aria-label="Modo" className="flex flex-wrap gap-4">
        {modos.map((m) => (
          <button
            key={m.modo}
            type="button"
            aria-pressed={modo === m.modo}
            onClick={() => setModo(m.modo)}
            className="flex flex-col items-start rounded-2xl border border-borda bg-superficie px-6 py-3 text-left transition-colors hover:border-primaria aria-pressed:border-primaria aria-pressed:bg-primaria-suave"
          >
            <span className="font-semibold">{m.rotulo}</span>
            <span className="text-sm text-texto-suave">{m.texto}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Cena3D modo={modo} escolhida={escolhida} aoEscolher={setEscolhida} />

        <aside aria-live="polite" className="flex flex-col gap-4 self-start rounded-2xl border border-borda bg-superficie p-6 lg:sticky lg:top-24">
          <span className="text-sm font-medium tracking-wider text-texto-suave uppercase">{camadas.find((c) => c.camada === escolhida.camada)!.titulo}</span>
          <h2 className="text-2xl font-bold tracking-[-0.02em] break-words">{escolhida.nome}</h2>
          <p>{escolhida.descricao}</p>
          <p className={`text-sm ${ativa(escolhida) ? 'text-entrada' : 'text-texto-suave'}`}>
            {ativa(escolhida) ? 'Entra neste modo.' : 'Não entra neste modo.'}
          </p>
          <a
            href={`${ENDERECO_DO_CODIGO}/tree/main/${escolhida.caminho}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 text-sm font-medium text-primaria hover:underline"
          >
            Ver o código
            <ExternalLink aria-hidden className="size-4 opacity-70" />
          </a>
        </aside>
      </div>

      <Transparencia />
    </article>
  )
}
