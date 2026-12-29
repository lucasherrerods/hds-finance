import { Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Interruptor } from '../../shared'
import { Balao, buscarPreferenciasDaIa, CampoDeMensagem, definirPreferenciasDaIa, Ficha, Pensando, type Mensagem } from '../admin'
import { explicarAporte, type PedidoDeAporte } from './api'

type Props = { pedido: PedidoDeAporte; codigos: string[] }

/** A IA só explica o plano que está na tela, e só depois de a pessoa ligar. Nada sai ao abrir. */
export function ExplicarPlano({ pedido, codigos }: Props) {
  const [ligado, setLigado] = useState<boolean | null>(null)
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [pensando, setPensando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    void buscarPreferenciasDaIa().then((r) => {
      if (!ativo) return
      if (r.ok) setLigado(r.explicarAporte)
      else setErro(r.mensagem)
    })
    return () => {
      ativo = false
    }
  }, [])

  // Espera a api confirmar: antes disso, uma pergunta seria recusada.
  async function mudar(novo: boolean) {
    setLigado(null)
    const r = await definirPreferenciasDaIa({ explicarAporte: novo })
    setLigado(r.ok ? novo : !novo)
    setErro(r.ok ? null : r.mensagem)
  }

  async function perguntar(texto: string) {
    const pergunta = texto.trim()
    if (!pergunta || pensando) return
    const anteriores = mensagens.filter((m) => !m.falhou).map(({ daPessoa, texto }) => ({ daPessoa, texto }))
    setPensando(true)
    setMensagens((atuais) => [...atuais, { daPessoa: true, texto: pergunta }])
    const r = await explicarAporte(pedido, pergunta, anteriores)
    setMensagens((atuais) => [...atuais, r.ok ? { daPessoa: false, texto: r.dados.resposta } : { daPessoa: false, texto: r.mensagem, falhou: true }])
    setPensando(false)
  }

  const prontas = ['Por que ficou assim?', 'E se a bolsa cair 20%?', ...(codigos[0] ? [`E se eu colocar tudo em ${codigos[0]}?`] : [])]

  return (
    <section aria-label="Entender o plano" className="flex min-w-0 flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <h3 className="titulo-do-cartao flex items-center gap-2">
          <Sparkles aria-hidden className="size-4 opacity-70" />
          Entender o plano
        </h3>
        <Interruptor rotulo="Explicações da IA" ligado={ligado ?? false} desativado={ligado === null} aoMudar={(novo) => void mudar(novo)} />
      </div>
      <p className="text-sm text-texto-suave">
        O Gemini, do Google, recebe os códigos dos ativos, as porcentagens e o que você escrever. Valores em reais e quantidades de cotas do plano não vão. Ele explica, não recomenda, e pode errar.
      </p>
      {erro && (
        <p role="alert" className="text-saida">
          {erro}
        </p>
      )}
      {ligado && (
        <>
          {(mensagens.length > 0 || pensando) && (
            <div role="log" aria-label="Conversa sobre o plano" className="flex flex-col gap-3">
              {mensagens.map((m, i) => (
                <Balao key={i} {...m} aoPerguntar={(p) => void perguntar(p)} />
              ))}
              {pensando && <Pensando />}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {prontas.map((p) => (
              <Ficha key={p} desativada={pensando} aoClicar={() => void perguntar(p)}>
                {p}
              </Ficha>
            ))}
          </div>
          <CampoDeMensagem pensando={pensando} aoEnviar={(t) => void perguntar(t)} exemplo="Pergunte sobre o plano" />
        </>
      )}
    </section>
  )
}
