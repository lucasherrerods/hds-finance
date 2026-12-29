import { CarFront, ExternalLink, GraduationCap, House, Pencil, PiggyBank, Plane, ShoppingBag, Target, Trophy, type LucideIcon } from 'lucide-react'
import { Barra, formatarData, formatarMoeda } from '../../shared'
import type { Objetivo, TipoDeObjetivo } from './api'
import { fraseDoObjetivo } from './frases'

export const tiposDeObjetivo: Record<TipoDeObjetivo, { nome: string; icone: LucideIcon; tom: string; barra: string }> = {
  Reserva: { nome: 'Reserva', icone: PiggyBank, tom: 'text-grafico-3', barra: 'bg-grafico-3' },
  Viagem: { nome: 'Viagem', icone: Plane, tom: 'text-grafico-1', barra: 'bg-grafico-1' },
  Casa: { nome: 'Casa', icone: House, tom: 'text-grafico-4', barra: 'bg-grafico-4' },
  Carro: { nome: 'Carro', icone: CarFront, tom: 'text-grafico-5', barra: 'bg-grafico-5' },
  Estudo: { nome: 'Estudo', icone: GraduationCap, tom: 'text-grafico-1', barra: 'bg-grafico-1' },
  Compra: { nome: 'Compra', icone: ShoppingBag, tom: 'text-atencao', barra: 'bg-grafico-2' },
  Outro: { nome: 'Outro', icone: Target, tom: 'text-primaria', barra: 'bg-primaria' },
}

const corDoTom = { bom: 'text-entrada', atencao: 'text-atencao', neutro: 'text-texto-suave' }

const nomeDoEndereco = (endereco: string) => (URL.canParse(endereco) ? new URL(endereco).hostname.replace(/^www\./, '') : endereco)

type Props = { objetivo: Objetivo; aoGuardar: () => void; aoEditar: () => void }

export function CartaoDoObjetivo({ objetivo: o, aoGuardar, aoEditar }: Props) {
  const { icone: Icone, tom, barra } = tiposDeObjetivo[o.tipo] ?? tiposDeObjetivo.Outro
  const frase = fraseDoObjetivo(o)

  return (
    <li aria-label={o.nome} className="flex flex-col overflow-hidden rounded-2xl border border-borda bg-superficie">
      {o.realizado && (
        <p className="flex items-center gap-2 bg-grafico-2/20 px-4 py-2 text-sm font-medium text-atencao sm:px-6">
          <Trophy aria-hidden className="size-4" />
          Objetivo realizado!
        </p>
      )}
      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <span className={`icone-da-lista bg-fundo ${tom}`}>
            <Icone aria-hidden className="size-5" />
          </span>
          <h2 className="min-w-0 flex-1 text-lg font-semibold tracking-tight wrap-anywhere">{o.nome}</h2>
          <button
            type="button"
            aria-label={`Editar ${o.nome}`}
            onClick={aoEditar}
            className="grid size-10 shrink-0 place-items-center rounded-full text-texto-suave transition-colors hover:bg-fundo hover:text-texto"
          >
            <Pencil aria-hidden className="size-4" />
          </button>
        </div>
        <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
          <span className="text-2xl font-semibold tracking-tight">{formatarMoeda(o.guardado)}</span>
          <span className="text-sm text-texto-suave">de {formatarMoeda(o.meta)}</span>
        </p>
        <div className="flex flex-col gap-2">
          <Barra fracao={o.percentual / 100} cor={barra} />
          <p className="flex justify-between gap-4 text-sm text-texto-suave">
            <span>{o.percentual}%</span>
            {o.prazo && <span>Prazo {formatarData(o.prazo)}</span>}
          </p>
        </div>
        {frase && <p className={`text-sm tabular-nums ${corDoTom[frase.tom]}`}>{frase.texto}</p>}
        {o.links.length > 0 && (
          <ul aria-label={`Links de ${o.nome}`} className="flex flex-col gap-1">
            {o.links.map((l, i) => (
              <li key={i}>
                <a href={l.endereco} target="_blank" rel="noopener noreferrer" title={l.endereco} className="flex min-h-8 items-center gap-2 text-sm text-primaria hover:underline">
                  <ExternalLink aria-hidden className="size-4 shrink-0 opacity-70" />
                  <span className="truncate">{l.nome ?? nomeDoEndereco(l.endereco)}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {o.titulos.length > 0 ? (
          <p className="mt-auto text-sm text-texto-suave">
            Pelo valor de {o.titulos.length === 1 ? '1 investimento vinculado' : `${o.titulos.length} investimentos vinculados`}.
          </p>
        ) : (
          <button
            type="button"
            aria-label={`Mudar o valor guardado em ${o.nome}`}
            onClick={aoGuardar}
            className="mt-auto min-h-11 rounded-full border border-borda text-sm font-medium transition-colors hover:border-primaria"
          >
            {o.realizado ? 'Mudar o valor' : 'Guardar dinheiro'}
          </button>
        )}
      </div>
    </li>
  )
}
