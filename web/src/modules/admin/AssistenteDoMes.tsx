import { ChartNoAxesColumn, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Dialogo, formatarMes } from '../../shared'
import { buscarAnalise, perguntar, type MesDoFechamento } from './api'
import { Balao, CampoDeMensagem, Ficha, Pensando, type Mensagem } from './pecasDaConversa'

type Props = { mes: MesDoFechamento }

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
            <Pensando />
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
          <CampoDeMensagem pensando={pensando} aoEnviar={aoPerguntar} exemplo="Pergunte sobre seus gastos" />
          <p className="text-center text-xs text-texto-suave">Os gastos vêm das suas contas. A IA pode errar no texto e nas metas. A conversa some ao recarregar.</p>
        </div>
      </div>
    </div>
  )
}
