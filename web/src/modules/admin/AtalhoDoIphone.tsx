import { KeyRound, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatarData } from '../../shared'
import { criarToken, listarTokens, revogarToken, type TokenDoAtalho } from './api'

const botao =
  'flex items-center gap-2 self-start rounded-full border border-borda bg-superficie px-6 py-3 font-medium hover:border-primaria transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50'

const dia = (iso: string) => formatarData(iso.slice(0, 10))

/**
 * Tokens do atalho do iPhone, que registra a compra feita com a Carteira na hora.
 * O token aparece uma vez só, logo depois de criado: a api guarda apenas o resumo dele.
 */
export function AtalhoDoIphone() {
  const [tokens, setTokens] = useState<TokenDoAtalho[]>([])
  const [nome, setNome] = useState('')
  const [novo, setNovo] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    listarTokens().then((r) => (r.ok ? setTokens(r.tokens) : setErro(r.mensagem)))
  }, [])

  async function criar() {
    setOcupado(true)
    const r = await criarToken(nome)
    setOcupado(false)
    if (!r.ok) return setErro(r.mensagem)
    const { token, ...dados } = r.token
    setTokens((atuais) => [...atuais, { ...dados, usadoEm: null }])
    setNovo(token)
    setNome('')
    setErro(null)
  }

  async function revogar(id: number) {
    const r = await revogarToken(id)
    if (!r.ok) return setErro(r.mensagem)
    setTokens((atuais) => atuais.filter((t) => t.id !== id))
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-2 text-sm text-texto-suave">
          Nome do aparelho
          <input
            value={nome}
            maxLength={40}
            onChange={(e) => setNome(e.target.value)}
            placeholder="iPhone"
            className="h-10 w-48 rounded-xl border border-borda bg-fundo px-3 text-base text-texto outline-none focus-visible:border-primaria focus-visible:ring-2 focus-visible:ring-primaria/30"
          />
        </label>
        <button type="button" onClick={criar} disabled={ocupado} className={botao}>
          <KeyRound aria-hidden className="size-4 opacity-70" />
          Criar token
        </button>
      </div>
      {novo && (
        <div role="status" className="flex flex-col gap-2 rounded-xl border border-borda bg-fundo p-4">
          <p className="text-sm text-texto-suave">Copie agora para o atalho: ele não aparece de novo.</p>
          <code className="break-all select-all">{novo}</code>
        </div>
      )}
      {tokens.length > 0 && (
        <ul className="flex flex-col gap-2">
          {tokens.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-4">
              <span className="flex flex-col">
                <span>{t.nome}</span>
                <span className="text-sm text-texto-suave">
                  Criado em {dia(t.criadoEm)}
                  {t.usadoEm ? ` · usado em ${dia(t.usadoEm)}` : ' · nunca usado'}
                </span>
              </span>
              <button
                type="button"
                aria-label={`Revogar ${t.nome}`}
                title="Revogar"
                onClick={() => revogar(t.id)}
                className="grid size-8 place-items-center rounded-full text-texto-suave transition-colors hover:bg-fundo hover:text-saida"
              >
                <Trash2 aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {erro && (
        <p role="alert" className="text-saida">
          {erro}
        </p>
      )}
    </div>
  )
}
