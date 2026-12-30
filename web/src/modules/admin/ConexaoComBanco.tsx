import { RefreshCw, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatarData, formatarMomento } from '../../shared'
import { atualizarBanco, buscarConexaoDoBanco, type ConexaoDoBanco } from './api'

const problemas: Record<NonNullable<ConexaoDoBanco['problema']>, string> = {
  AutorizacaoVencida: 'A autorização do banco venceu. Renove no Pluggy Passport; até lá, dá para incluir os arquivos.',
  ChaveRecusada: 'A chave do Pluggy não vale mais. Crie outra no Pluggy Passport e troque no servidor.',
  ForaDoAr: 'O Pluggy não respondeu na última vez. Ele tenta de novo sozinho.',
}

const DIAS_DE_AVISO = 15

function avisosDe({ problema, venceEm, faturaQueNaoFechou }: ConexaoDoBanco) {
  const avisos = problema ? [problemas[problema]] : []
  if (!problema && venceEm && new Date(venceEm).getTime() - Date.now() < DIAS_DE_AVISO * 86_400_000)
    avisos.push(`A autorização do banco vence em ${formatarData(venceEm.slice(0, 10))}. Renove no Pluggy Passport.`)
  if (faturaQueNaoFechou)
    avisos.push(`A fatura que vence em ${formatarData(faturaQueNaoFechou)} não bateu com o total do banco. Inclua o PDF dela.`)
  return avisos
}

type Props = {
  /** Chegou coisa nova: quem mostra a frase recarrega o histórico. */
  aoAtualizar: (mensagem: string) => void
  className?: string
}

/** Quando o banco foi lido pela última vez, e o botão para ler de novo. Só aparece na conta que tem a conexão. */
export function ConexaoComBanco({ aoAtualizar, className = '' }: Props) {
  const [conexao, setConexao] = useState<ConexaoDoBanco | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [resposta, setResposta] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    // Sem resposta, a linha só não aparece: o painel funciona sem ela.
    void buscarConexaoDoBanco().then((r) => ativo && r.ok && setConexao(r.conexao))
    return () => {
      ativo = false
    }
  }, [])

  if (!conexao?.ligada) return null

  async function atualizar() {
    setOcupado(true)
    setResposta(null)
    const r = await atualizarBanco()
    const depois = await buscarConexaoDoBanco()
    setOcupado(false)
    if (depois.ok) setConexao(depois.conexao)
    if (!r.ok) setResposta(r.mensagem)
    else if (r.muitoRecente) setResposta('Acabou de atualizar. Espere uns minutos.')
    else if (r.novas === 0) setResposta('Nada de novo no banco.')
    else aoAtualizar(`${r.novas} ${r.novas === 1 ? 'transação nova' : 'transações novas'} do banco.`)
  }

  return (
    <section aria-label="Conexão com o banco" className={`flex flex-col gap-2 text-sm text-texto-suave ${className}`}>
      <div className="flex items-center gap-2">
        <span>{conexao.bancoLidoEm ? `Banco lido em ${formatarMomento(conexao.bancoLidoEm)}` : 'Banco ainda não lido'}</span>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => void atualizar()}
          className="flex items-center gap-2 rounded-full px-2 py-1 font-medium text-texto transition-colors hover:bg-superficie disabled:opacity-50"
        >
          <RefreshCw aria-hidden className={`size-4 opacity-70 ${ocupado ? 'motion-safe:animate-spin' : ''}`} />
          {ocupado ? 'Atualizando…' : 'Atualizar'}
        </button>
        {resposta && <span role="status">{resposta}</span>}
      </div>
      {avisosDe(conexao).map((aviso) => (
        <p key={aviso} className="flex max-w-[60ch] items-start gap-2">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 opacity-70" />
          {aviso}
        </p>
      ))}
    </section>
  )
}
