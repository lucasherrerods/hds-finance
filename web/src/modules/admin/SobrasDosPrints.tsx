import { useState } from 'react'
import { CaixaDeMarcar, Dialogo, folhaNoCelular, formatarData, formatarMoeda } from '../../shared'
import { apagarTransacao, type DadosDaTransacao } from './api'

type Props = {
  sobras: DadosDaTransacao[]
  aoApagar: (mensagem: string) => void
  aoFechar: () => void
}

/** Compras dos prints que a fatura fechada não trouxe: quase sempre um valor lido errado, que contaria duas vezes. */
export function SobrasDosPrints({ sobras, aoApagar, aoFechar }: Props) {
  const [marcadas, setMarcadas] = useState(() => new Set(sobras.keys()))
  const [apagando, setApagando] = useState(false)
  const [falha, setFalha] = useState('')

  const alternar = (i: number) =>
    setMarcadas((atuais) => {
      const novas = new Set(atuais)
      if (!novas.delete(i)) novas.add(i)
      return novas
    })

  async function apagar() {
    setApagando(true)
    const falhas = new Set<number>()
    let mensagem = ''
    for (const i of marcadas) {
      const resultado = await apagarTransacao(sobras[i])
      if (!resultado.ok) {
        falhas.add(i)
        mensagem = resultado.mensagem
      }
    }
    setApagando(false)
    const apagadas = marcadas.size - falhas.size
    if (apagadas > 0) aoApagar(`${apagadas} ${apagadas === 1 ? 'compra do print saiu' : 'compras dos prints saíram'} do histórico.`)
    if (falhas.size === 0) return aoFechar()
    setMarcadas(falhas)
    setFalha(mensagem)
  }

  return (
    <Dialogo
      rotulo="Compras que a fatura não confirmou"
      aoFechar={aoFechar}
      entrada="baixo"
      className={`text-left text-base ${folhaNoCelular('sm:max-w-xl')}`}
      cabecalho={<h2 className="text-xl font-semibold tracking-tight">A fatura não confirmou estas compras</h2>}
    >
      <p className="max-w-[60ch] text-texto-suave">
        Elas vieram dos prints, mas não estão na fatura fechada. Se o valor foi lido errado, a compra está contando duas vezes: apague. Se vai vir
        na próxima fatura, mantenha.
      </p>
      <ul className="flex flex-col divide-y divide-borda">
        {sobras.map((s, i) => (
          <li key={i}>
            <CaixaDeMarcar marcada={marcadas.has(i)} aoMudar={() => alternar(i)} alinharNoTopo className="py-4">
              <span className="flex items-start gap-4">
                <span className="min-w-0 flex-1">
                  <span className="block break-words">{s.descricao}</span>
                  <span className="text-sm text-texto-suave">{formatarData(s.data)}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatarMoeda(s.valor)}</span>
              </span>
            </CaixaDeMarcar>
          </li>
        ))}
      </ul>
      {falha && (
        <p role="alert" className="text-sm text-saida">
          {falha}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={apagando || marcadas.size === 0}
          onClick={() => void apagar()}
          className="rounded-full bg-primaria px-6 py-3 font-semibold text-primaria-texto disabled:opacity-50"
        >
          {apagando ? 'Apagando…' : 'Apagar marcadas'}
        </button>
        <button type="button" disabled={apagando} onClick={aoFechar} className="rounded-full px-6 py-3 text-texto-suave hover:text-texto">
          Manter todas
        </button>
      </div>
    </Dialogo>
  )
}
