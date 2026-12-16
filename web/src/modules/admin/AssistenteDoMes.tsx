import { ArrowLeft, MessageCircleQuestion, MessagesSquare, SendHorizontal, Sparkles, TriangleAlert } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Dialogo, folhaNoCelular } from '../../shared'
import { buscarAnalise, perguntar, type Analise, type MensagemDoChat, type MesDoFechamento } from './api'

type Props = { mes: MesDoFechamento }

/** A falha aparece na conversa, mas não volta para a IA como se fosse uma resposta. */
type Mensagem = MensagemDoChat & { falhou?: boolean }

const TAMANHO_DA_PERGUNTA = 500

const cartao = 'flex flex-col gap-4 rounded-2xl bg-fundo p-4'
const iconeRedondo = 'grid size-10 shrink-0 place-items-center rounded-full text-texto-suave transition-colors hover:text-texto'

/**
 * Área admin: um ícone no topo abre a análise do mês. Ao perguntar, o modal vira uma conversa.
 * Ela vive só na memória da tela: continua ao fechar e abrir o modal, e some ao recarregar a página.
 */
export function AssistenteDoMes({ mes }: Props) {
  const [aberto, setAberto] = useState(false)
  const [conversando, setConversando] = useState(false)
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [pensando, setPensando] = useState(false)

  async function enviar(texto: string) {
    const pergunta = texto.trim()
    if (!pergunta || pensando) return
    const anteriores = mensagens.filter((m) => !m.falhou).map(({ daPessoa, texto }) => ({ daPessoa, texto }))
    setConversando(true)
    setPensando(true)
    setMensagens((atuais) => [...atuais, { daPessoa: true, texto: pergunta }])
    const resultado = await perguntar(pergunta, anteriores)
    setMensagens((atuais) => [
      ...atuais,
      resultado.ok ? { daPessoa: false, texto: resultado.resposta } : { daPessoa: false, texto: resultado.mensagem, falhou: true },
    ])
    setPensando(false)
  }

  return (
    <>
      <button type="button" onClick={() => setAberto(true)} aria-label="Assistente" title="Assistente" className={`${iconeRedondo} hover:bg-superficie`}>
        <Sparkles aria-hidden className="size-5" />
      </button>
      {aberto && (
        <Dialogo
          rotulo="Assistente"
          aoFechar={() => setAberto(false)}
          entrada="baixo"
          className={folhaNoCelular('sm:max-w-xl')}
          cabecalho={
            <div className="flex items-center gap-2">
              {conversando && (
                <button type="button" onClick={() => setConversando(false)} aria-label="Voltar para a análise" className={`${iconeRedondo} hover:bg-fundo`}>
                  <ArrowLeft aria-hidden className="size-5" />
                </button>
              )}
              <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
                <Sparkles aria-hidden className="size-5 text-primaria" />
                Assistente
              </h2>
            </div>
          }
        >
          {conversando ? (
            <Conversa mensagens={mensagens} pensando={pensando} aoEnviar={(texto) => void enviar(texto)} />
          ) : (
            <>
              <AnaliseDoMes mes={mes} />
              <Pergunte
                pensando={pensando}
                aoEnviar={(texto) => void enviar(texto)}
                aoContinuar={mensagens.length > 0 ? () => setConversando(true) : undefined}
              />
            </>
          )}
        </Dialogo>
      )}
    </>
  )
}

/** Atalhos para as perguntas mais comuns: um clique e já pergunta. */
const PERGUNTAS_PRONTAS = [
  'Quanto gastei com Alimentação este mês?',
  'Onde mais gastei nos últimos 3 meses?',
  'Qual o resumo do mês passado?',
  'O que você me recomenda para o próximo mês?',
]

function AnaliseDoMes({ mes }: { mes: MesDoFechamento }) {
  const [analise, setAnalise] = useState<Analise | null | 'carregando'>('carregando')
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    buscarAnalise(mes).then((resultado) => {
      if (!ativo) return
      if (resultado.ok) setAnalise(resultado.analise)
      else {
        setAnalise(null)
        setErro(resultado.mensagem)
      }
    })
    return () => {
      ativo = false
    }
  }, [mes])

  return (
    <div className={cartao} aria-label="Análise do mês" role="group">
      <h3 className="font-semibold">Análise do mês</h3>
      {analise === 'carregando' && <p className="text-texto-suave">Analisando…</p>}
      {erro && <p role="alert" className="text-saida">{erro}</p>}
      {analise && analise !== 'carregando' && (
        <>
          <p className={analise.comentario ? '' : 'text-texto-suave'}>
            {analise.comentario ?? 'O comentário da IA aparece aqui quando a chave do Gemini estiver configurada.'}
          </p>
          {analise.alertas.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {analise.alertas.map((alerta) => (
                <li key={`${alerta.tipo}-${alerta.assunto}`} className="flex items-start gap-2">
                  <TriangleAlert aria-hidden className="mt-1 size-4 shrink-0 text-saida" />
                  {alerta.texto}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-texto-suave">Nenhum gasto fora do padrão neste mês.</p>
          )}
        </>
      )}
    </div>
  )
}

type PropsDoEnvio = { pensando: boolean; aoEnviar: (texto: string) => void }

function Pergunte({ aoContinuar, ...envio }: PropsDoEnvio & { aoContinuar?: () => void }) {
  return (
    <div className={cartao}>
      <h3 className="flex items-center gap-2 font-semibold">
        <MessageCircleQuestion aria-hidden className="size-4 text-primaria" />
        Pergunte
      </h3>
      <CampoDeMensagem {...envio} />
      <div className="flex flex-wrap gap-2" aria-label="Perguntas prontas" role="group">
        {PERGUNTAS_PRONTAS.map((pronta) => (
          <button
            key={pronta}
            type="button"
            disabled={envio.pensando}
            onClick={() => envio.aoEnviar(pronta)}
            className="rounded-full border border-borda px-4 py-2 text-left text-sm text-texto-suave transition-colors hover:text-texto disabled:opacity-50"
          >
            {pronta}
          </button>
        ))}
      </div>
      {aoContinuar && (
        <button type="button" onClick={aoContinuar} className="flex items-center gap-2 self-start text-sm font-medium text-primaria hover:underline">
          <MessagesSquare aria-hidden className="size-4 opacity-70" />
          Continuar a conversa
        </button>
      )}
    </div>
  )
}

function Conversa({ mensagens, pensando, aoEnviar }: PropsDoEnvio & { mensagens: Mensagem[] }) {
  const lista = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (lista.current) lista.current.scrollTop = lista.current.scrollHeight
  }, [mensagens, pensando])

  return (
    <div className="flex flex-col gap-4">
      <div
        ref={lista}
        role="log"
        aria-label="Conversa"
        tabIndex={0}
        className="flex h-[56dvh] flex-col gap-2 overflow-y-auto overscroll-contain rounded-2xl bg-fundo p-4"
      >
        {/* Com poucas mensagens, a conversa começa embaixo, perto do campo. */}
        <div aria-hidden className="mt-auto" />
        {mensagens.map((mensagem, i) => (
          <Balao key={i} {...mensagem} />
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
      <CampoDeMensagem pensando={pensando} aoEnviar={aoEnviar} focar />
      <p className="text-sm text-texto-suave">A IA pode errar: confira antes de decidir. A conversa some ao recarregar a página.</p>
    </div>
  )
}

/** "tabular-nums" faz o balão obedecer ao botão de ocultar valores. */
function Balao({ daPessoa, texto, falhou }: Mensagem) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      role={falhou ? 'alert' : undefined}
      className={`max-w-[85%] rounded-2xl px-4 py-2 break-words whitespace-pre-line tabular-nums ${
        daPessoa
          ? 'self-end rounded-br-sm bg-primaria text-primaria-texto'
          : `self-start rounded-bl-sm border border-borda bg-superficie ${falhou ? 'text-saida' : ''}`
      }`}
    >
      <span className="sr-only">{daPessoa ? 'Você: ' : 'Assistente: '}</span>
      {texto}
    </motion.div>
  )
}

/** Enter envia e Shift+Enter quebra a linha, como nos aplicativos de mensagem. O campo cresce com o texto. */
function CampoDeMensagem({ pensando, aoEnviar, focar = false }: PropsDoEnvio & { focar?: boolean }) {
  const [texto, setTexto] = useState('')
  const campo = useRef<HTMLTextAreaElement>(null)
  const vazio = !texto.trim()

  useEffect(() => {
    if (focar) campo.current?.focus()
  }, [focar])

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
        ref={campo}
        aria-label="Pergunte"
        value={texto}
        rows={1}
        maxLength={TAMANHO_DA_PERGUNTA}
        enterKeyHint="send"
        placeholder="Escreva sua pergunta"
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
          e.preventDefault()
          enviar()
        }}
        className="field-sizing-content max-h-32 min-w-0 flex-1 resize-none rounded-3xl border border-borda bg-fundo px-4 py-2"
      />
      <button
        type="submit"
        disabled={vazio || pensando}
        aria-label="Perguntar"
        className="grid size-10 shrink-0 place-items-center rounded-full bg-primaria text-primaria-texto transition-opacity disabled:opacity-50"
      >
        <SendHorizontal aria-hidden className="size-5" />
      </button>
    </form>
  )
}
