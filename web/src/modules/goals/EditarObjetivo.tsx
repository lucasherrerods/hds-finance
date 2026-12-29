import { Trash2 } from 'lucide-react'
import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import { CaixaDeMarcar, Dialogo, folhaNoCelular, formatarData, formatarMoeda, lerValor, valorParaCampo } from '../../shared'
import { Abas } from '../dashboard'
import { apagarObjetivo, buscarVinculos, guardarNoObjetivo, salvarObjetivo, type Objetivo, type TipoDeObjetivo, type Vinculos } from './api'
import { tiposDeObjetivo } from './CartaoDoObjetivo'
import { campo } from './estilos'
import { comEsquema, LinksDoObjetivo, type LinkEmEdicao } from './LinksDoObjetivo'

const principal = 'min-h-11 rounded-full bg-primaria px-6 font-semibold text-primaria-texto transition-opacity disabled:opacity-50'

type Props = { aoFechar: () => void; /** Já salvou: a tela busca a lista de novo e mostra a frase. */ aoSalvar: (mensagem: string) => void }

function Folha({ titulo, aoFechar, largura = 'sm:max-w-lg', children }: { titulo: string; aoFechar: () => void; largura?: Parameters<typeof folhaNoCelular>[0]; children: ReactNode }) {
  return (
    <Dialogo
      rotulo={titulo}
      aoFechar={aoFechar}
      entrada="baixo"
      className={folhaNoCelular(largura)}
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
  const [titulos, setTitulos] = useState(objetivo?.titulos ?? [])
  const [percentual, setPercentual] = useState(valorParaCampo(objetivo?.percentualDaRendaFixa))
  /** Nulo até a pessoa escolher: aí vale o que o objetivo já usa. */
  const [emReais, setEmReais] = useState<boolean | null>(null)
  const [links, setLinks] = useState<LinkEmEdicao[]>((objetivo?.links ?? []).map((l) => ({ endereco: l.endereco, nome: l.nome ?? '', foto: l.foto ?? null })))
  const [novoLink, setNovoLink] = useState('')
  const [aba, setAba] = useState('objetivo')
  const [vinculos, setVinculos] = useState<Vinculos | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const id = useId()

  useEffect(() => {
    let ativo = true
    void buscarVinculos().then((lidos) => {
      if (!ativo || !lidos) return
      setVinculos(lidos)
      // O que já foi resgatado sai da posição, e do objetivo também. Sem posição nenhuma, os vínculos ficam como estão.
      if (lidos.titulos.length > 0) setTitulos((atuais) => atuais.filter((t) => lidos.titulos.some((l) => l.titulo === t)))
    })
    return () => {
      ativo = false
    }
  }, [])

  const disponiveis = (vinculos?.titulos ?? []).filter((t) => t.objetivoId === null || t.objetivoId === objetivo?.id)
  const vinculado = disponiveis.filter((t) => titulos.includes(t.titulo)).reduce((soma, t) => soma + t.valor, 0)
  const rendaFixaPorMes = vinculos?.rendaFixaPorMes ?? null
  const podeSerParte = rendaFixaPorMes !== null || objetivo?.percentualDaRendaFixa != null
  const comValorFixo = objetivo?.porMes != null && objetivo.percentualDaRendaFixa == null
  const usaParte = podeSerParte && !(emReais ?? comValorFixo)
  const parte = percentual.trim() ? lerValor(percentual) : null
  const daParte = parte !== null && rendaFixaPorMes !== null ? Math.round(rendaFixaPorMes * parte) / 100 : null

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    const dados = {
      nome: nome.trim(),
      tipo,
      meta: lerValor(meta),
      // O vinculado e a parte da renda fixa são refeitos pela api; estes valores só valem se a posição sumir.
      guardado: titulos.length > 0 ? (disponiveis.length > 0 ? Math.round(vinculado * 100) / 100 : (objetivo?.guardado ?? 0)) : guardado.trim() ? lerValor(guardado) : 0,
      porMes: usaParte ? (parte === null ? null : daParte || (objetivo?.porMes ?? null)) : porMes.trim() ? lerValor(porMes) : null,
      prazo: prazo || null,
      titulos,
      percentualDaRendaFixa: usaParte ? parte : null,
      links: [...links, ...(novoLink.trim() ? [{ endereco: comEsquema(novoLink.trim()), nome: '', foto: null }] : [])].map((l) => ({ endereco: l.endereco, nome: l.nome.trim() || null, foto: l.foto })),
    }
    if (!dados.nome) return setErro('Dê um nome ao objetivo.')
    if (!(dados.meta > 0)) return setErro('Informe quanto você quer juntar.')
    if (dados.percentualDaRendaFixa !== null && !(Number.isInteger(dados.percentualDaRendaFixa) && dados.percentualDaRendaFixa >= 1 && dados.percentualDaRendaFixa <= 100))
      return setErro('A parte da renda fixa vai de 1 a 100%, sem casas decimais.')
    if (dados.links.some((l) => !URL.canParse(l.endereco))) return setErro('Confira os links.')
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
    <Folha titulo={objetivo ? 'Editar objetivo' : 'Novo objetivo'} aoFechar={aoFechar} largura="sm:max-w-2xl">
      <form onSubmit={(e) => void salvar(e)} className="flex flex-col gap-6">
        <Abas
          rotulo="Partes do objetivo"
          abas={[
            { chave: 'objetivo', rotulo: 'Objetivo' },
            { chave: 'links', rotulo: links.length > 0 ? `Links (${links.length})` : 'Links' },
          ]}
          selecionada={aba}
          aoSelecionar={setAba}
          idDoPainel={`${id}-painel`}
        />
        <div id={`${id}-painel`} role="tabpanel" aria-label={aba === 'links' ? 'Links' : 'Objetivo'} className="flex flex-col gap-4 sm:min-h-96">
          {aba === 'links' ? (
            <LinksDoObjetivo links={links} aoMudar={setLinks} novo={novoLink} aoMudarNovo={setNovoLink} />
          ) : (
            <>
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
              {titulos.length > 0 ? (
                <div className="flex min-w-0 flex-col justify-end gap-2">
                  <span className="text-sm text-texto-suave">Quanto já guardou</span>
                  <output aria-label="Quanto já guardou" className="flex h-11 items-center font-semibold tabular-nums">
                    {formatarMoeda(disponiveis.length > 0 ? vinculado : (objetivo?.guardado ?? 0))}
                  </output>
                </div>
              ) : (
                <Rotulo id={`${id}-guardado`} texto="Quanto já guardou (R$)">
                  <input id={`${id}-guardado`} inputMode="decimal" value={guardado} onChange={(e) => setGuardado(e.target.value)} placeholder="0,00" className={campo} />
                </Rotulo>
              )}
              <Rotulo id={`${id}-prazo`} texto="Prazo (opcional)">
                <input id={`${id}-prazo`} type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} className={campo} />
              </Rotulo>
              {usaParte ? (
                <Rotulo id={`${id}-parte`} texto="Por mês (% da renda fixa)">
                  <input id={`${id}-parte`} inputMode="numeric" value={percentual} onChange={(e) => setPercentual(e.target.value)} placeholder="Ex.: 40" className={campo} />
                </Rotulo>
              ) : (
                <Rotulo id={`${id}-por-mes`} texto="Por mês (R$, opcional)">
                  <input id={`${id}-por-mes`} inputMode="decimal" value={porMes} onChange={(e) => setPorMes(e.target.value)} placeholder="0,00" className={campo} />
                </Rotulo>
              )}
            </div>
            {podeSerParte && (
              <p className="text-sm text-texto-suave tabular-nums">
                {usaParte && rendaFixaPorMes !== null && (
                  <>
                    {daParte ? `Dá ${formatarMoeda(daParte)} por mês, de ` : 'O seu aporte põe '}
                    {formatarMoeda(rendaFixaPorMes)} {daParte ? 'que vão para a renda fixa no aporte.' : 'por mês na renda fixa.'}{' '}
                  </>
                )}
                <button type="button" onClick={() => setEmReais(usaParte)} className="font-medium text-primaria underline underline-offset-4">
                  {usaParte ? 'Usar um valor fixo' : 'Usar uma parte da renda fixa'}
                </button>
              </p>
            )}
            {disponiveis.length > 0 && (
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 font-semibold">Investimentos deste objetivo</legend>
                <p className="text-sm text-texto-suave">O que você marcar vira o "já guardou" e se atualiza a cada posição da B3 que você incluir.</p>
                <ul className="flex max-h-56 flex-col overflow-y-auto pr-4">
                  {disponiveis.map((t) => (
                    <li key={t.titulo} className="border-t border-borda py-2 first:border-0">
                      <CaixaDeMarcar
                        marcada={titulos.includes(t.titulo)}
                        aoMudar={(marcada) => setTitulos((atuais) => (marcada ? [...atuais, t.titulo] : atuais.filter((a) => a !== t.titulo)))}
                      >
                        <span className="flex items-center justify-between gap-4">
                          <span className="flex min-w-0 flex-col">
                            <span className="wrap-anywhere">{t.nome}</span>
                            <span className="text-sm text-texto-suave">{t.vencimento ? `vence ${formatarData(t.vencimento)}` : t.titulo}</span>
                          </span>
                          <span className="whitespace-nowrap tabular-nums">{formatarMoeda(t.valor)}</span>
                        </span>
                      </CaixaDeMarcar>
                    </li>
                  ))}
                </ul>
              </fieldset>
            )}
            </>
          )}
        </div>
        {erro && <Erro>{erro}</Erro>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {objetivo ? (
            <button
              type="button"
              aria-label="Apagar objetivo"
              title="Apagar objetivo"
              disabled={ocupado}
              onClick={() => void apagar()}
              className="grid size-11 place-items-center rounded-full text-saida transition-colors hover:bg-saida/10 disabled:opacity-50"
            >
              <Trash2 aria-hidden className="size-5" />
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
