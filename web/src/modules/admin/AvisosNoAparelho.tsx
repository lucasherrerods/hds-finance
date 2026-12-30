import { BellOff, BellRing, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Interruptor } from '../../shared'
import { ligarAviso, testarNotificacao, type TipoDeAviso } from './api'
import { ativarNotificacoes, desativarNotificacoes, lerNotificacoes, type EstadoDasNotificacoes, type SituacaoDasNotificacoes } from './notificacoes'

const explicacao: Record<Exclude<SituacaoDasNotificacoes, 'desligada'>, string> = {
  instalar: 'No iPhone, abra este site no Safari, toque em Compartilhar e em "Adicionar à Tela de Início". Depois, abra pelo ícone novo e volte aqui para ativar.',
  'sem-suporte': 'Este navegador não recebe notificações de sites.',
  bloqueada: 'As notificações deste site estão bloqueadas. Libere nos ajustes do navegador ou do aparelho e volte aqui.',
  inativa: 'Este aparelho ainda não recebe avisos.',
  ativa: 'Este aparelho recebe os avisos da sua conta.',
}

const avisos: { tipo: TipoDeAviso; nome: string; texto: string }[] = [
  { tipo: 'Limite', nome: 'Limite do mês', texto: 'Quando uma compra do atalho passa de 80% ou chega ao limite de um grupo.' },
  { tipo: 'Manha', nome: 'Bom dia', texto: 'De manhã: quanto do mês você já usou, o que costuma cair hoje e, na segunda, se está na hora de incluir um extrato.' },
  { tipo: 'Dia', nome: 'Seu dia', texto: 'À noite: as compras de hoje e a conta confirmada que costuma cair amanhã.' },
  { tipo: 'Semana', nome: 'Resumo da semana', texto: 'Na segunda, comparando com a semana anterior.' },
  { tipo: 'Fechamento', nome: 'Fechamento do mês', texto: 'Quando um extrato completa o mês.' },
  { tipo: 'Banco', nome: 'Conexão com o banco', texto: 'Quando ela para e precisa de você.' },
]

const botaoSecundario =
  'flex w-fit items-center gap-2 rounded-full border border-borda px-4 py-2 font-medium transition-colors hover:bg-fundo disabled:opacity-50'

/** Liga e desliga os avisos neste aparelho. Some quando o servidor não tem notificações configuradas. */
export function AvisosNoAparelho({ className }: { className?: string }) {
  const [estado, setEstado] = useState<EstadoDasNotificacoes | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [teste, setTeste] = useState<string | null>(null)

  useEffect(() => {
    lerNotificacoes().then((r) => (r.ok ? setEstado(r.estado) : setErro(r.mensagem)))
  }, [])

  if (!erro && (!estado || estado.situacao === 'desligada')) return null

  const mudar = (parte: Partial<EstadoDasNotificacoes>) => setEstado((atual) => atual && { ...atual, ...parte })

  const marcar = (tipo: TipoDeAviso, ligado: boolean) =>
    setEstado((atual) => atual && { ...atual, desligados: ligado ? atual.desligados.filter((t) => t !== tipo) : [...atual.desligados, tipo] })

  async function ativar(chave: string) {
    setOcupado(true)
    const r = await ativarNotificacoes(chave)
    setOcupado(false)
    setErro(r.ok ? null : r.mensagem)
    if (r.ok) mudar({ situacao: r.situacao })
  }

  async function desativar() {
    setOcupado(true)
    await desativarNotificacoes()
    setOcupado(false)
    setErro(null)
    mudar({ situacao: 'inativa' })
  }

  async function testar() {
    setOcupado(true)
    setTeste(null)
    const r = await testarNotificacao()
    setOcupado(false)
    setErro(r.ok ? null : r.mensagem)
    if (r.ok) setTeste(r.recebido ? 'Teste enviado. Ele deve aparecer em alguns segundos.' : 'Nenhum aparelho recebeu. Desative e ative de novo.')
  }

  // Muda na hora e volta atrás se o servidor recusar.
  async function ligar(tipo: TipoDeAviso, ligado: boolean) {
    marcar(tipo, ligado)
    const r = await ligarAviso(tipo, ligado)
    setErro(r.ok ? null : r.mensagem)
    if (!r.ok) marcar(tipo, !ligado)
  }

  const { situacao, chave } = estado ?? {}
  return (
    <section aria-label="Notificações" className={className}>
      <span className="flex items-start gap-3">
        <BellRing aria-hidden className="mt-0.5 size-5 shrink-0 text-primaria" />
        <span className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">Notificações</h2>
          <span className="max-w-[60ch] text-texto-suave">
            Avisos da sua conta na tela do aparelho. Eles nunca mostram valores.
          </span>
        </span>
      </span>
      {situacao && situacao !== 'desligada' && (
        <div className="flex flex-col gap-3 border-t border-borda pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p role="status" className="max-w-[60ch] text-sm text-texto-suave">
            {explicacao[situacao]}
          </p>
          {chave && situacao === 'inativa' && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => void ativar(chave)}
              className="flex w-fit shrink-0 items-center gap-2 rounded-full bg-primaria px-4 py-2 font-medium text-primaria-texto transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <BellRing aria-hidden className="size-4" />
              {ocupado ? 'Ativando…' : 'Ativar notificações'}
            </button>
          )}
          {situacao === 'ativa' && (
            <div className="flex shrink-0 flex-wrap gap-2">
              <button type="button" disabled={ocupado} onClick={() => void testar()} className={botaoSecundario}>
                <Send aria-hidden className="size-4 opacity-70" />
                Enviar um teste
              </button>
              <button type="button" disabled={ocupado} onClick={() => void desativar()} className={botaoSecundario}>
                <BellOff aria-hidden className="size-4 opacity-70" />
                Desativar
              </button>
            </div>
          )}
        </div>
      )}
      {teste && (
        <p role="status" className="text-sm text-texto-suave">
          {teste}
        </p>
      )}
      {situacao === 'ativa' && (
        <ul className="flex flex-col gap-4 border-t border-borda pt-4">
          {avisos.filter(({ tipo }) => tipo !== 'Banco' || estado?.comBanco).map(({ tipo, nome, texto }) => (
            <li key={tipo} className="flex items-center justify-between gap-4">
              <span className="flex flex-col">
                <span className="font-medium">{nome}</span>
                <span className="max-w-[60ch] text-sm text-texto-suave">{texto}</span>
              </span>
              <Interruptor rotulo={nome} ligado={!estado?.desligados.includes(tipo)} aoMudar={(ligado) => void ligar(tipo, ligado)} />
            </li>
          ))}
        </ul>
      )}
      {erro && (
        <p role="alert" className="text-saida">
          {erro}
        </p>
      )}
    </section>
  )
}
