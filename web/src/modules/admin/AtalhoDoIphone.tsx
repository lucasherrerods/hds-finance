import { Check, Copy, KeyRound, Smartphone } from 'lucide-react'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { enderecoAbsolutoDoAdmin, formatarData } from '../../shared'
import { criarToken, listarTokens, revogarToken, type TokenDoAtalho } from './api'
import { scriptDoWidget } from './scriptDoWidget'

const dia = (iso: string) => formatarData(iso.slice(0, 10))

/**
 * O token do atalho do iPhone, que registra a compra feita com a Carteira na hora.
 * Existe um por vez. Ele aparece uma vez só, logo depois de criado: a api guarda apenas o resumo dele.
 */
export function AtalhoDoIphone() {
  const [tokens, setTokens] = useState<TokenDoAtalho[] | null>(null)
  const [nome, setNome] = useState('')
  const [novo, setNovo] = useState<string | null>(null)
  const [copiado, setCopiado] = useState<'token' | 'script' | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const idNome = useId()

  useEffect(() => {
    listarTokens().then((r) => (r.ok ? setTokens(r.tokens) : setErro(r.mensagem)))
  }, [])

  async function criar(evento: FormEvent) {
    evento.preventDefault()
    setOcupado(true)
    const r = await criarToken(nome)
    setOcupado(false)
    if (!r.ok) return setErro(r.mensagem)
    const { token, ...dados } = r.token
    setTokens([{ ...dados, usadoEm: null }])
    setNovo(token)
    setNome('')
    setErro(null)
  }

  async function revogar(id: number) {
    const r = await revogarToken(id)
    if (!r.ok) return setErro(r.mensagem)
    setTokens((atuais) => (atuais ?? []).filter((t) => t.id !== id))
    setNovo(null)
    setErro(null)
  }

  async function copiar(texto: string, qual: 'token' | 'script') {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(qual)
    } catch {
      setCopiado(null)
    }
  }

  if (tokens === null) return erro ? <Erro mensagem={erro} /> : null
  const atual = tokens[0]

  return (
    <div className="flex flex-col gap-4">
      {atual ? (
        <div className="flex items-center justify-between gap-4 rounded-xl bg-fundo p-4">
          <span className="flex min-w-0 items-center gap-4">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-superficie text-texto-suave">
              <Smartphone className="size-5 opacity-70" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{atual.nome}</span>
              <span className="text-sm text-texto-suave">
                Criado em {dia(atual.criadoEm)} · {atual.usadoEm ? `último uso em ${dia(atual.usadoEm)}` : 'ainda não usado'}
              </span>
            </span>
          </span>
          <button
            type="button"
            aria-label={`Revogar ${atual.nome}`}
            onClick={() => revogar(atual.id)}
            className="shrink-0 rounded-full border border-borda px-4 py-2 text-sm font-medium text-texto-suave transition-colors hover:border-saida hover:text-saida"
          >
            Revogar
          </button>
        </div>
      ) : (
        <form onSubmit={criar} className="flex max-w-md flex-col gap-2">
          <label htmlFor={idNome} className="text-sm text-texto-suave">
            Nome do aparelho
          </label>
          <div className="flex items-center gap-2 rounded-full border border-borda bg-fundo p-1 transition-colors focus-within:border-primaria focus-within:ring-2 focus-within:ring-primaria/30">
            <input
              id={idNome}
              value={nome}
              maxLength={40}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: iPhone"
              className="h-10 min-w-0 flex-1 bg-transparent pl-4 outline-none placeholder:text-texto-suave/70"
            />
            <button
              type="submit"
              disabled={ocupado}
              className="flex h-10 shrink-0 items-center gap-2 rounded-full border border-borda bg-superficie px-4 font-medium transition-colors hover:border-primaria disabled:opacity-50"
            >
              <KeyRound aria-hidden className="size-4 opacity-70" />
              Criar token
            </button>
          </div>
        </form>
      )}
      {novo && (
        <div role="status" className="flex flex-col gap-2 rounded-xl border border-primaria/40 p-4">
          <p className="text-sm text-texto-suave">Copie agora para o atalho. Ele não aparece de novo.</p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-fundo px-3 py-2 text-sm select-all" title={novo}>
              {novo}
            </code>
            <button
              type="button"
              onClick={() => copiar(novo, 'token')}
              className="flex shrink-0 items-center gap-2 rounded-full border border-borda px-4 py-2 text-sm font-medium transition-colors hover:border-primaria"
            >
              {copiado === 'token' ? <Check aria-hidden className="size-4 text-entrada" /> : <Copy aria-hidden className="size-4 opacity-70" />}
              {copiado === 'token' ? 'Copiado' : 'Copiar'}
            </button>
          </div>
        </div>
      )}
      {atual && !novo && <p className="text-sm text-texto-suave">Para trocar de aparelho ou de token, revogue este e crie outro.</p>}
      {atual && (
        <div className="flex flex-col gap-2 rounded-xl bg-fundo p-4">
          <p className="font-medium">Widget na tela de bloqueio</p>
          <p className="text-sm text-texto-suave">
            Mostra quanto ainda dá para gastar hoje e o livre do mês. Instale o app Scriptable, crie um script com o texto copiado e adicione o widget do Scriptable
            na tela de bloqueio. Na primeira vez, o script pede este mesmo token e o guarda só no Keychain do iPhone. Escreva
            &quot;discreto&quot; no parâmetro do widget para ver porcentagem em vez de R$.
          </p>
          <button
            type="button"
            onClick={() => copiar(scriptDoWidget(enderecoAbsolutoDoAdmin()), 'script')}
            className="flex w-fit items-center gap-2 rounded-full border border-borda bg-superficie px-4 py-2 text-sm font-medium transition-colors hover:border-primaria"
          >
            {copiado === 'script' ? <Check aria-hidden className="size-4 text-entrada" /> : <Copy aria-hidden className="size-4 opacity-70" />}
            {copiado === 'script' ? 'Script copiado' : 'Copiar script do widget'}
          </button>
        </div>
      )}
      {erro && <Erro mensagem={erro} />}
    </div>
  )
}

function Erro({ mensagem }: { mensagem: string }) {
  return (
    <p role="alert" className="text-saida">
      {mensagem}
    </p>
  )
}
