import { SendHorizontal, TriangleAlert } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { formatarMoeda } from '../../shared'
import { IconeDaCategoria } from '../dashboard'
import type { Analise, ItemDaResposta, MensagemDoChat } from './api'

/** `soNaTela`: falhas e a análise aparecem na conversa, mas não voltam para a IA. */
export type Mensagem = MensagemDoChat & { falhou?: boolean; soNaTela?: boolean; itens?: ItemDaResposta[]; proximas?: string[]; analise?: Analise }

const TAMANHO_DA_PERGUNTA = 500

export function Pensando() {
  return (
    <div role="status" aria-label="Pensando" className="flex gap-1 self-start rounded-2xl rounded-bl-sm border border-borda bg-superficie px-4 py-4">
      {[0, 1, 2].map((ponto) => (
        <motion.span
          key={ponto}
          className="size-2 rounded-full bg-texto-suave"
          animate={{ opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: ponto * 0.2 }}
        />
      ))}
    </div>
  )
}

export function Ficha({ desativada, aoClicar, children }: { desativada?: boolean; aoClicar: () => void; children: string | string[] }) {
  return (
    <button
      type="button"
      disabled={desativada}
      onClick={aoClicar}
      className="min-h-10 shrink-0 rounded-full border border-borda px-4 text-sm text-texto-suave transition-colors hover:border-primaria hover:text-texto disabled:opacity-50"
    >
      {children}
    </button>
  )
}

/** "tabular-nums" faz o balão obedecer ao botão de ocultar valores. */
export function Balao({ daPessoa, texto, falhou, itens = [], proximas = [], analise, aoPerguntar }: Mensagem & { aoPerguntar: (texto: string) => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex max-w-[92%] flex-col gap-3 sm:max-w-[85%] ${daPessoa ? 'self-end' : 'self-start'}`}>
      <div
        role={falhou ? 'alert' : undefined}
        className={`rounded-2xl px-4 py-3 break-words whitespace-pre-line tabular-nums ${
          daPessoa ? 'rounded-br-sm bg-topo text-sobre-topo' : `rounded-bl-sm border border-borda bg-superficie ${falhou ? 'text-saida' : ''}`
        }`}
      >
        <span className="sr-only">{daPessoa ? 'Você: ' : 'Assistente: '}</span>
        {texto}
      </div>
      {itens.length > 0 && (
        <ul aria-label="Detalhes" className="flex flex-col divide-y divide-borda rounded-2xl border border-borda bg-superficie px-4 sm:min-w-96">
          {itens.map((item) => (
            <li key={item.nome} className="flex items-center gap-3 py-3">
              <span className="icone-da-lista bg-fundo text-primaria">
                <IconeDaCategoria categoria={item.categoria} className="size-5 sm:size-4" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{item.nome}</span>
                <span className="text-sm text-texto-suave">{item.categoria}</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{formatarMoeda(item.valor)}</span>
            </li>
          ))}
        </ul>
      )}
      {analise && <Alertas analise={analise} />}
      {proximas.length > 0 && (
        <div role="group" aria-label="Continue perguntando" className="hidden flex-wrap gap-2 md:flex">
          {proximas.map((p) => (
            <Ficha key={p} aoClicar={() => aoPerguntar(p)}>
              {p}
            </Ficha>
          ))}
        </div>
      )}
    </motion.div>
  )
}

function Alertas({ analise }: { analise: Analise }) {
  if (analise.alertas.length === 0) return <p className="px-4 text-texto-suave">Nenhum gasto fora do padrão neste mês.</p>
  return (
    <ul aria-label="Alertas do mês" className="flex flex-col divide-y divide-borda rounded-2xl border border-borda bg-superficie px-4 tabular-nums">
      {analise.alertas.map((alerta) => (
        <li key={`${alerta.tipo}-${alerta.assunto}`} className="flex items-start gap-3 py-3">
          <TriangleAlert aria-hidden className="mt-1 size-4 shrink-0 text-saida" />
          {alerta.texto}
        </li>
      ))}
    </ul>
  )
}

/** Enter envia e Shift+Enter quebra a linha, como nos aplicativos de mensagem. O campo cresce com o texto. */
export function CampoDeMensagem({ pensando, aoEnviar, exemplo }: { pensando: boolean; aoEnviar: (texto: string) => void; exemplo: string }) {
  const [texto, setTexto] = useState('')
  const vazio = !texto.trim()

  function enviar() {
    if (vazio || pensando) return
    aoEnviar(texto)
    setTexto('')
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        enviar()
      }}
      className="flex items-end gap-2"
    >
      <textarea
        aria-label="Pergunte"
        value={texto}
        rows={1}
        maxLength={TAMANHO_DA_PERGUNTA}
        enterKeyHint="send"
        placeholder={exemplo}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
          e.preventDefault()
          enviar()
        }}
        className="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-3xl border border-borda bg-fundo px-4 py-2.5 outline-none focus-visible:border-primaria focus-visible:ring-2 focus-visible:ring-primaria/30"
      />
      <button
        type="submit"
        disabled={vazio || pensando}
        aria-label="Perguntar"
        className="grid size-11 shrink-0 place-items-center rounded-full bg-primaria text-primaria-texto transition-opacity disabled:opacity-50"
      >
        <SendHorizontal aria-hidden className="size-5" />
      </button>
    </form>
  )
}
