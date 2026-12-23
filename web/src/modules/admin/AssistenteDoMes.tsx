import { ChartNoAxesColumn, SendHorizontal, Sparkles, TriangleAlert } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Dialogo, formatarMes, formatarMoeda } from '../../shared'
import { IconeDaCategoria } from '../dashboard'
import { buscarAnalise, perguntar, type Analise, type ItemDaResposta, type MensagemDoChat, type MesDoFechamento } from './api'

type Props = { mes: MesDoFechamento }

/** `soNaTela`: falhas e a análise aparecem na conversa, mas não voltam para a IA. */
type Mensagem = MensagemDoChat & { falhou?: boolean; soNaTela?: boolean; itens?: ItemDaResposta[]; proximas?: string[]; analise?: Analise }

const TAMANHO_DA_PERGUNTA = 500

/** As perguntas mais comuns: um clique e já pergunta. */
const PERGUNTAS_FREQUENTES = [
  'Quais são minhas assinaturas?',
  'Quanto gastei com Alimentação este mês?',
  'Onde mais gastei nos últimos 3 meses?',
  'Qual o resumo do mês passado?',
  'O que você me recomenda para o próximo mês?',
]

/**
 * Área admin: um ícone no topo abre o assistente em tela cheia. Nada vai para a IA ao abrir: só ao perguntar
 * ou pedir a análise do mês. A conversa vive na memória da tela: continua ao fechar e abrir, e some ao recarregar.
 */
export function AssistenteDoMes({ mes }: Props) {
  const [aberto, setAberto] = useState(false)
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [pensando, setPensando] = useState(false)
  const nomeDoMes = formatarMes(mes.ano, mes.mes).toLowerCase()

  async function conversar(pergunta: Mensagem, responder: () => Promise<Omit<Mensagem, 'daPessoa'>>) {
    if (pensando) return
    setPensando(true)
    setMensagens((atuais) => [...atuais, pergunta])
    const resposta = await responder()
    setMensagens((atuais) => [...atuais, { daPessoa: false, ...resposta }])
    setPensando(false)
  }

  function enviar(texto: string) {
    const pergunta = texto.trim()
    if (!pergunta) return
    const anteriores = mensagens.filter((m) => !m.falhou && !m.soNaTela).map(({ daPessoa, texto }) => ({ daPessoa, texto }))
    void conversar({ daPessoa: true, texto: pergunta }, async () => {
      const r = await perguntar(pergunta, anteriores)
      return r.ok ? { texto: r.resposta, itens: r.itens, proximas: r.proximas } : { texto: r.mensagem, falhou: true }
    })
  }

  function analisar() {
    void conversar({ daPessoa: true, texto: `Analise ${nomeDoMes}`, soNaTela: true }, async () => {
      const r = await buscarAnalise(mes)
      if (!r.ok) return { texto: r.mensagem, falhou: true }
      const analise = r.analise ?? undefined
      return { texto: analise?.comentario ?? 'A IA não comentou agora, mas aqui está o que as contas mostram.', analise, soNaTela: true }
    })
  }

  const atalhos = { pensando, aoPerguntar: enviar, aoAnalisar: analisar, nomeDoMes }

  return (
    <>
      <button
        type="button"
        aria-label="Assistente"
        title="Assistente"
        onClick={() => setAberto(true)}
        className="grid size-10 shrink-0 place-items-center rounded-full text-texto-suave transition-colors hover:text-texto"
      >
        <Sparkles aria-hidden className="size-5" />
      </button>
      {aberto && (
        <Dialogo
          rotulo="Assistente"
          aoFechar={() => setAberto(false)}
          entrada="baixo"
          telaCheia
          className=""
          cabecalho={
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <Sparkles aria-hidden className="size-5" />
              Assistente
            </h2>
          }
        >
          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] md:grid-cols-[18rem_minmax(0,1fr)] lg:grid-cols-[22rem_minmax(0,1fr)]">
            <aside aria-label="Atalhos do assistente" className="hidden overflow-y-auto border-r border-borda bg-superficie p-6 md:block">
              <Atalhos {...atalhos} />
            </aside>
            <Conversa mensagens={mensagens} {...atalhos} />
          </div>
        </Dialogo>
      )}
    </>
  )
}

type PropsDosAtalhos = { pensando: boolean; aoPerguntar: (texto: string) => void; aoAnalisar: () => void; nomeDoMes: string }

function Atalhos({ pensando, aoPerguntar, aoAnalisar, nomeDoMes }: PropsDosAtalhos) {
  return (
    <div className="flex flex-col gap-6">
      <button
        type="button"
        disabled={pensando}
        onClick={aoAnalisar}
        className="flex min-h-11 items-center justify-center gap-2 rounded-full bg-primaria px-4 font-semibold text-primaria-texto transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        <ChartNoAxesColumn aria-hidden className="size-5" />
        Analisar {nomeDoMes}
      </button>
      <section aria-label="Perguntas frequentes" className="flex flex-col gap-2">
        <h3 className="text-sm text-texto-suave">Perguntas frequentes</h3>
        <ul className="flex flex-col gap-2">
          {PERGUNTAS_FREQUENTES.map((pergunta) => (
            <li key={pergunta}>
              <button
                type="button"
                disabled={pensando}
                onClick={() => aoPerguntar(pergunta)}
                className="min-h-11 w-full rounded-2xl border border-borda bg-fundo px-4 py-2 text-left text-sm transition-colors hover:border-primaria disabled:opacity-50"
              >
                {pergunta}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function Conversa({ mensagens, ...atalhos }: PropsDosAtalhos & { mensagens: Mensagem[] }) {
  const { pensando, aoPerguntar, aoAnalisar } = atalhos
  const lista = useRef<HTMLDivElement>(null)
  const vazia = mensagens.length === 0

  useEffect(() => {
    if (lista.current && !vazia) lista.current.scrollTop = lista.current.scrollHeight
  }, [mensagens, pensando, vazia])

  return (
    <div className="flex min-h-0 flex-col">
      <div ref={lista} role="log" aria-label="Conversa" tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6 outline-none sm:px-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          {vazia && (
            <>
              <div className="flex flex-col gap-2 md:py-16 md:text-center">
                <p className="text-2xl font-bold tracking-[-0.02em]">O que você quer saber?</p>
                <p className="text-texto-suave">Pergunte sobre os seus gastos. Os valores saem das contas do painel.</p>
              </div>
              {/* No computador, os atalhos já estão ao lado. */}
              <div className="md:hidden">
                <Atalhos {...atalhos} />
              </div>
            </>
          )}
          {mensagens.map((mensagem, i) => (
            <Balao key={i} {...mensagem} proximas={i === mensagens.length - 1 && !pensando ? mensagem.proximas : undefined} aoPerguntar={aoPerguntar} />
          ))}
          {pensando && (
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
          )}
        </div>
      </div>
      <div className="border-t border-borda bg-superficie px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-2">
          {!vazia && (
            <div aria-label="Atalhos" role="group" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:hidden">
              <Ficha desativada={pensando} aoClicar={aoAnalisar}>Analisar o mês</Ficha>
              {PERGUNTAS_FREQUENTES.map((pergunta) => (
                <Ficha key={pergunta} desativada={pensando} aoClicar={() => aoPerguntar(pergunta)}>
                  {pergunta}
                </Ficha>
              ))}
            </div>
          )}
          <CampoDeMensagem pensando={pensando} aoEnviar={aoPerguntar} />
          <p className="text-center text-xs text-texto-suave">Os gastos vêm das suas contas. A IA pode errar no texto e nas metas. A conversa some ao recarregar.</p>
        </div>
      </div>
    </div>
  )
}

function Ficha({ desativada, aoClicar, children }: { desativada?: boolean; aoClicar: () => void; children: string | string[] }) {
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
function Balao({ daPessoa, texto, falhou, itens = [], proximas = [], analise, aoPerguntar }: Mensagem & { aoPerguntar: (texto: string) => void }) {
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
function CampoDeMensagem({ pensando, aoEnviar }: { pensando: boolean; aoEnviar: (texto: string) => void }) {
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
        placeholder="Pergunte sobre seus gastos"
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
