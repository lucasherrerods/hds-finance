import { Activity, Clock, FileX, ShieldCheck, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatarData } from '../../shared'
import { buscarNumerosPublicos, type NumerosPublicos } from './api'

type Estado = { carregando: true } | { carregando: false; numeros: NumerosPublicos | null }

/** Os números ao vivo do servidor, cada um ao lado da regra que o explica. */
export function Transparencia() {
  const [estado, setEstado] = useState<Estado>({ carregando: true })

  useEffect(() => {
    let ativo = true
    void buscarNumerosPublicos().then((numeros) => ativo && setEstado({ carregando: false, numeros }))
    return () => {
      ativo = false
    }
  }, [])

  const numeros = estado.carregando ? null : estado.numeros

  return (
    <section aria-labelledby="transparencia" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 id="transparencia" className="text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
          Transparência
        </h2>
        <p className="max-w-[60ch] text-texto-suave">
          O servidor conta o que acontece, sem saber o que veio no arquivo. Os números vivem só na memória e zeram a cada nova versão.
        </p>
      </div>
      {!estado.carregando && !numeros && <p className="text-texto-suave">O servidor não respondeu agora. Tente de novo em instantes.</p>}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Numero icone={Activity} rotulo="Extratos lidos na demonstração" valor={numeros?.extratosLidosNaDemo.toLocaleString('pt-BR')}>
          Lidos do stream, somados em memória e descartados no fim da requisição.
        </Numero>
        <Numero icone={FileX} rotulo="Arquivos recusados" valor={numeros?.extratosRecusadosNaDemo.toLocaleString('pt-BR')}>
          O erro diz só a linha do arquivo, nunca o conteúdo.
        </Numero>
        <Numero
          icone={Clock}
          rotulo="Tempo médio da leitura"
          valor={numeros ? (numeros.tempoMedioDaLeituraEmMs === null ? '—' : `${numeros.tempoMedioDaLeituraEmMs} ms`) : undefined}
        >
          Contado só com o tempo, sem tamanho nem nome do arquivo.
        </Numero>
        <Numero icone={ShieldCheck} rotulo="Guardados da demonstração" valor="0">
          Não existe banco, cache nem arquivo temporário para quem só testa.
        </Numero>
      </ul>
      {numeros && <p className="text-sm text-texto-suave">Contando desde {formatarData(numeros.desde.slice(0, 10))}.</p>}
    </section>
  )
}

function Numero({ icone: Icone, rotulo, valor, children }: { icone: LucideIcon; rotulo: string; valor?: string; children: string }) {
  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-borda bg-superficie p-6">
      <span className="flex items-center gap-2 text-sm text-texto-suave">
        <Icone aria-hidden className="size-4 opacity-70" />
        {rotulo}
      </span>
      <span className="text-3xl font-bold tracking-tight tabular-nums">{valor ?? '…'}</span>
      <span className="text-sm text-texto-suave">{children}</span>
    </li>
  )
}
