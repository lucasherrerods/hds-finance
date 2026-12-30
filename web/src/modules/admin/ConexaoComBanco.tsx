import { Landmark, RefreshCw, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatarData, formatarMomento } from '../../shared'
import { atualizarBanco, buscarConexaoDoBanco, type ConexaoDoBanco } from './api'
import { botaoSecundario } from './botaoSecundario'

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

/** Nula enquanto não responde, sem resposta ou em conta sem a conexão: aí nada aparece, e o painel funciona igual. */
function useConexaoDoBanco() {
  const [conexao, setConexao] = useState<ConexaoDoBanco | null>(null)

  useEffect(() => {
    let ativo = true
    void buscarConexaoDoBanco().then((r) => ativo && r.ok && setConexao(r.conexao))
    return () => {
      ativo = false
    }
  }, [])

  return [conexao?.ligada ? conexao : null, setConexao] as const
}

function Avisos({ conexao }: { conexao: ConexaoDoBanco }) {
  return avisosDe(conexao).map((aviso) => (
    <p key={aviso} className="flex max-w-[60ch] items-start gap-2 text-sm text-texto-suave">
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-atencao" />
      {aviso}
    </p>
  ))
}

/** Na visão geral, a conexão só aparece quando algo pede atenção. */
export function AvisosDoBanco() {
  const [conexao] = useConexaoDoBanco()
  if (!conexao || avisosDe(conexao).length === 0) return null
  return (
    <section aria-label="Avisos da conexão com o banco" className="flex flex-col gap-2">
      <Avisos conexao={conexao} />
    </section>
  )
}

type Props = {
  /** Chegou coisa nova: quem mostra a frase recarrega o histórico. */
  aoAtualizar: (mensagem: string) => void
  className?: string
}

/** No perfil: quando o banco foi lido pela última vez, e o botão para ler de novo. */
export function ConexaoComBanco({ aoAtualizar, className = '' }: Props) {
  const [conexao, setConexao] = useConexaoDoBanco()
  const [ocupado, setOcupado] = useState(false)
  const [resposta, setResposta] = useState<string | null>(null)

  if (!conexao) return null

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
    <section aria-label="Conexão com o banco" className={className}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <span className="flex items-start gap-3">
          <Landmark aria-hidden className="mt-0.5 size-5 shrink-0 text-primaria" />
          <span className="flex flex-col gap-1">
            <span className="font-semibold">Conexão com o banco</span>
            <span className="text-texto-suave">{conexao.bancoLidoEm ? `Banco lido em ${formatarMomento(conexao.bancoLidoEm)}` : 'Banco ainda não lido'}</span>
          </span>
        </span>
        <button type="button" disabled={ocupado} onClick={() => void atualizar()} className={botaoSecundario}>
          <RefreshCw aria-hidden className={`size-4 opacity-70 ${ocupado ? 'motion-safe:animate-spin' : ''}`} />
          {ocupado ? 'Atualizando…' : 'Atualizar'}
        </button>
      </div>
      {resposta && (
        <p role="status" className="text-sm text-texto-suave">
          {resposta}
        </p>
      )}
      <Avisos conexao={conexao} />
    </section>
  )
}
