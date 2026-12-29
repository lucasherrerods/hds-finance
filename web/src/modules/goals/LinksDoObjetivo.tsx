import { Camera, ExternalLink, ImageOff, Plus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { buscarPrevia, type PreviaDoLink } from './api'
import { campo } from './estilos'
import { nomeDoEndereco, tituloDoEndereco } from './enderecos'
import { reduzirFoto } from './reduzirFoto'

export type LinkEmEdicao = { endereco: string; nome: string; foto: string | null }

const LIMITE_DE_LINKS = 30

/** Quem digita "olx.com.br/..." não precisa escrever o https. */
export const comEsquema = (endereco: string) => (/^[a-z][a-z\d+.-]*:/i.test(endereco) ? endereco : `https://${endereco}`)

type Props = {
  links: LinkEmEdicao[]
  aoMudar: (links: LinkEmEdicao[]) => void
  /** O que está no campo e ainda não entrou na lista: salvar também o leva. */
  novo: string
  aoMudarNovo: (texto: string) => void
}

/** Os links do que a pessoa quer, cada um com a foto que o site oferece. */
export function LinksDoObjetivo({ links, aoMudar, novo, aoMudarNovo }: Props) {
  function adicionar() {
    if (!novo.trim()) return
    aoMudar([...links, { endereco: comEsquema(novo.trim()), nome: '', foto: null }])
    aoMudarNovo('')
  }

  return (
    <div className="flex flex-col gap-4">
      {links.length < LIMITE_DE_LINKS && (
        <div className="flex gap-2">
          <input
            aria-label="Novo link"
            inputMode="url"
            maxLength={2000}
            value={novo}
            onChange={(e) => aoMudarNovo(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              adicionar()
            }}
            placeholder="Cole o link do anúncio"
            className={campo}
          />
          <button type="button" onClick={adicionar} disabled={!novo.trim()} className="flex h-11 shrink-0 items-center gap-2 rounded-full border border-borda px-4 text-sm font-medium transition-colors hover:border-primaria disabled:opacity-50">
            <Plus aria-hidden className="size-4" />
            Adicionar
          </button>
        </div>
      )}
      {links.length === 0 ? (
        <p className="py-8 text-center text-texto-suave">Guarde aqui os anúncios do que você quer comprar.</p>
      ) : (
        <ul aria-label="Links" className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
          {links.map((link, i) => (
            <CartaoDoLink
              key={`${link.endereco}-${links.slice(0, i).filter((l) => l.endereco === link.endereco).length}`}
              link={link}
              aoMudar={(novo) => aoMudar(links.map((l, j) => (j === i ? { ...l, ...novo } : l)))}
              aoTirar={() => aoMudar(links.filter((_, j) => j !== i))}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

function CartaoDoLink({ link, aoMudar, aoTirar }: { link: LinkEmEdicao; aoMudar: (novo: Partial<LinkEmEdicao>) => void; aoTirar: () => void }) {
  /** Indefinida enquanto busca; nula quando o site não deixa ver. */
  const [previa, setPrevia] = useState<PreviaDoLink | null>()
  const [fotoRuim, setFotoRuim] = useState(false)
  const { endereco } = link
  useEffect(() => {
    let ativo = true
    void buscarPrevia(endereco).then((lida) => ativo && setPrevia(lida))
    return () => {
      ativo = false
    }
  }, [endereco])

  const site = nomeDoEndereco(endereco)
  const titulo = link.nome || previa?.titulo || tituloDoEndereco(endereco) || site
  const imagem = link.foto ?? previa?.imagem

  async function trocarFoto(arquivo: File | undefined) {
    if (!arquivo) return
    const foto = await reduzirFoto(arquivo)
    setFotoRuim(!foto)
    if (foto) aoMudar({ foto })
  }

  return (
    <li
      onPaste={(e) => {
        const colada = [...e.clipboardData.files].find((f) => f.type.startsWith('image/'))
        if (!colada) return
        e.preventDefault()
        void trocarFoto(colada)
      }}
      className="relative flex flex-col overflow-hidden rounded-2xl border border-borda bg-fundo">
      <a href={endereco} target="_blank" rel="noopener noreferrer" title={endereco} className="group flex flex-col">
        <span className={`grid aspect-video w-full place-items-center overflow-hidden bg-primaria-suave text-texto-suave ${!imagem && previa === undefined ? 'esqueleto' : ''}`}>
          {imagem ? (
            <img src={imagem} alt="" className="size-full object-cover" />
          ) : (
            previa !== undefined && <ImageOff aria-hidden className="size-6 opacity-60" />
          )}
        </span>
        <span className="flex flex-col gap-1 px-4 pt-3">
          <span className="line-clamp-2 leading-snug font-medium wrap-anywhere group-hover:underline">{titulo}</span>
          {titulo !== site && (
            <span className="flex items-center gap-1 text-sm text-texto-suave">
              <ExternalLink aria-hidden className="size-3.5 shrink-0 opacity-70" />
              <span className="truncate">{site}</span>
            </span>
          )}
        </span>
      </a>
      <div className="mt-auto px-4 pt-3 pb-4">
        <input aria-label={`Nome de ${titulo}`} maxLength={60} value={link.nome} onChange={(e) => aoMudar({ nome: e.target.value })} placeholder="Dar um nome (opcional)" className={`${campo} text-sm`} />
        {fotoRuim && (
          <p role="alert" className="pt-2 text-sm text-saida">
            Não consegui ler essa imagem.
          </p>
        )}
      </div>
      <label
        title="Escolha uma foto, ou copie a do anúncio e cole aqui no cartão"
        className="absolute top-2 left-2 flex h-10 min-w-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-borda bg-superficie px-3 text-sm text-texto-suave transition-colors focus-within:border-primaria hover:text-texto"
      >
        <Camera aria-hidden className="size-4" />
        <span className={imagem ? 'sr-only' : ''}>
          {imagem ? 'Trocar foto' : 'Pôr foto'}
          <span className="sr-only"> de {titulo}</span>
        </span>
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            void trocarFoto(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </label>
      <button
        type="button"
        aria-label={`Tirar ${titulo}`}
        title="Tirar o link"
        onClick={aoTirar}
        className="absolute top-2 right-2 grid size-10 place-items-center rounded-full border border-borda bg-superficie text-texto-suave transition-colors hover:text-saida"
      >
        <X aria-hidden className="size-4" />
      </button>
    </li>
  )
}
