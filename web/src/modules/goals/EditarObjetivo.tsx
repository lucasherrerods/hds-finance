import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Dialogo, folhaNoCelular, formatarMoeda, lerValor, valorParaCampo } from '../../shared'
import { apagarObjetivo, guardarNoObjetivo, salvarObjetivo, type Objetivo, type TipoDeObjetivo } from './api'
import { tiposDeObjetivo } from './CartaoDoObjetivo'

const campo = 'h-11 w-full min-w-0 rounded-full border border-borda bg-fundo px-4 outline-none focus:border-primaria focus:ring-2 focus:ring-primaria/30'
const principal = 'min-h-11 rounded-full bg-primaria px-6 font-semibold text-primaria-texto transition-opacity disabled:opacity-50'

type Props = { aoFechar: () => void; /** Já salvou: a tela busca a lista de novo e mostra a frase. */ aoSalvar: (mensagem: string) => void }

function Folha({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
  return (
    <Dialogo
      rotulo={titulo}
      aoFechar={aoFechar}
      entrada="baixo"
      className={folhaNoCelular('sm:max-w-lg')}
      cabecalho={<h2 className="text-lg font-semibold tracking-tight">{titulo}</h2>}
    >
      {children}
    </Dialogo>
  )
}

const Erro = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="text-saida">
    {children}
  </p>
)

/** Sem objetivo, cria um novo. */
export function EditarObjetivo({ objetivo, aoFechar, aoSalvar }: Props & { objetivo?: Objetivo }) {
  const [tipo, setTipo] = useState<TipoDeObjetivo>(objetivo?.tipo ?? 'Reserva')
  const [nome, setNome] = useState(objetivo?.nome ?? '')
  const [meta, setMeta] = useState(valorParaCampo(objetivo?.meta))
  const [guardado, setGuardado] = useState(valorParaCampo(objetivo?.guardado))
  const [porMes, setPorMes] = useState(valorParaCampo(objetivo?.porMes))
  const [prazo, setPrazo] = useState(objetivo?.prazo ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const id = useId()

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    const dados = {
      nome: nome.trim(),
      tipo,
      meta: lerValor(meta),
      guardado: guardado.trim() ? lerValor(guardado) : 0,
      porMes: porMes.trim() ? lerValor(porMes) : null,
      prazo: prazo || null,
    }
    if (!dados.nome) return setErro('Dê um nome ao objetivo.')
    if (!(dados.meta > 0)) return setErro('Informe quanto você quer juntar.')
    if (Number.isNaN(dados.guardado) || (dados.porMes !== null && !(dados.porMes > 0))) return setErro('Confira os valores.')
    setOcupado(true)
    const resultado = await salvarObjetivo(dados, objetivo?.id)
    setOcupado(false)
    if (!resultado.ok) return setErro(resultado.mensagem)
    aoSalvar(objetivo ? `"${dados.nome}" atualizado.` : `"${dados.nome}" criado.`)
  }

  async function apagar() {
    if (!objetivo || !window.confirm(`Apagar o objetivo "${objetivo.nome}"? Não dá para desfazer.`)) return
    setOcupado(true)
    const resultado = await apagarObjetivo(objetivo.id)
    setOcupado(false)
    if (!resultado.ok) return setErro(resultado.mensagem)
    aoSalvar(`"${objetivo.nome}" apagado.`)
  }

  return (
    <Folha titulo={objetivo ? 'Editar objetivo' : 'Novo objetivo'} aoFechar={aoFechar}>
      <form onSubmit={(e) => void salvar(e)} className="flex flex-col gap-4">
        <div role="radiogroup" aria-label="Tipo" className="flex flex-wrap gap-2">
          {(Object.keys(tiposDeObjetivo) as TipoDeObjetivo[]).map((t) => {
            const { nome: rotulo, icone: Icone } = tiposDeObjetivo[t]
            return (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={tipo === t}
                onClick={() => setTipo(t)}
                className={`flex min-h-10 items-center gap-2 rounded-full border px-3 text-sm transition-colors ${
                  tipo === t ? 'border-primaria bg-primaria-suave text-primaria' : 'border-borda text-texto-suave hover:text-texto'
                }`}
              >
                <Icone aria-hidden className="size-4" />
                {rotulo}
              </button>
            )
          })}
        </div>
        <Rotulo id={`${id}-nome`} texto="Nome">
          <input id={`${id}-nome`} value={nome} maxLength={60} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Viagem de férias" className={campo} />
        </Rotulo>
        <div className="grid grid-cols-2 gap-4">
          <Rotulo id={`${id}-meta`} texto="Quanto quer juntar (R$)">
            <input id={`${id}-meta`} inputMode="decimal" value={meta} onChange={(e) => setMeta(e.target.value)} placeholder="0,00" className={campo} />
          </Rotulo>
          <Rotulo id={`${id}-guardado`} texto="Quanto já guardou (R$)">
            <input id={`${id}-guardado`} inputMode="decimal" value={guardado} onChange={(e) => setGuardado(e.target.value)} placeholder="0,00" className={campo} />
          </Rotulo>
          <Rotulo id={`${id}-prazo`} texto="Prazo (opcional)">
            <input id={`${id}-prazo`} type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} className={campo} />
          </Rotulo>
          <Rotulo id={`${id}-por-mes`} texto="Por mês (opcional)">
            <input id={`${id}-por-mes`} inputMode="decimal" value={porMes} onChange={(e) => setPorMes(e.target.value)} placeholder="0,00" className={campo} />
          </Rotulo>
        </div>
        {erro && <Erro>{erro}</Erro>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {objetivo ? (
            <button type="button" disabled={ocupado} onClick={() => void apagar()} className="min-h-11 rounded-full px-4 text-sm text-texto-suave transition-colors hover:text-saida">
              Apagar objetivo
            </button>
          ) : (
            <span />
          )}
          <button type="submit" disabled={ocupado} className={principal}>
            {ocupado ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </Folha>
  )
}

function Rotulo({ id, texto, children }: { id: string; texto: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col justify-end gap-2">
      <label htmlFor={id} className="text-sm text-texto-suave">
        {texto}
      </label>
      {children}
    </div>
  )
}

/** Soma ou tira do que já foi guardado. É só uma anotação: nenhum dinheiro sai da conta. */
export function GuardarNoObjetivo({ objetivo, aoFechar, aoSalvar }: Props & { objetivo: Objetivo }) {
  const [valor, setValor] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const id = useId()

  async function mudar(sinal: 1 | -1) {
    const numero = lerValor(valor)
    if (!(numero > 0)) return setErro('Informe um valor.')
    if (sinal < 0 && numero > objetivo.guardado) return setErro(`Você guardou ${formatarMoeda(objetivo.guardado)} neste objetivo.`)
    setOcupado(true)
    const resultado = await guardarNoObjetivo(objetivo.id, sinal * numero)
    setOcupado(false)
    if (!resultado.ok) return setErro(resultado.mensagem)
    aoSalvar(sinal > 0 ? `${formatarMoeda(numero)} a mais em "${objetivo.nome}".` : `${formatarMoeda(numero)} a menos em "${objetivo.nome}".`)
  }

  return (
    <Folha titulo={objetivo.nome} aoFechar={aoFechar}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void mudar(1)
        }}
        className="flex flex-col gap-4"
      >
        <p className="text-texto-suave">Anote o que você guardou ou tirou. Isto não movimenta a sua conta.</p>
        <Rotulo id={id} texto="Valor (R$)">
          <input id={id} autoFocus inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" className={campo} />
        </Rotulo>
        {erro && <Erro>{erro}</Erro>}
        <div className="flex gap-2">
          <button type="button" disabled={ocupado || objetivo.guardado === 0} onClick={() => void mudar(-1)} className="min-h-11 flex-1 rounded-full border border-borda font-medium disabled:opacity-50">
            Tirar
          </button>
          <button type="submit" disabled={ocupado} className={`${principal} flex-1`}>
            Guardar
          </button>
        </div>
      </form>
    </Folha>
  )
}
