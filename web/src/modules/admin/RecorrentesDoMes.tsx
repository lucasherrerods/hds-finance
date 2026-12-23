import { Check, Clock, Pencil, Plus, Repeat, TrendingUp, X } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { Dialogo, folhaNoCelular, formatarMoeda } from '../../shared'
import { IconeDaCategoria, tomDaCategoria } from '../dashboard'
import { definirRecorrente, removerRecorrente, type DefinicaoDeRecorrente, type Recorrente } from './api'

type Props = {
  recorrentes: Recorrente[]
  /** Depois de salvar, para o painel buscar o histórico de novo. */
  aoMudar: (mensagem: string) => void
}

type Edicao = { novo: true } | { novo: false; recorrente: Recorrente }

/** Para o cartão das contas a pagar levar até aqui. */
export const ID_DOS_RECORRENTES = 'recorrentes'

const botaoPequeno =
  'grid size-8 shrink-0 place-items-center rounded-full border border-borda text-texto-suave transition-colors hover:border-primaria hover:text-texto'

/**
 * O que se repete todo mês. A api sugere pela repetição, e o admin decide: confirma, diz que não é recorrente,
 * corrige o valor e o dia ou adiciona um que ainda não se repetiu. O total é o fixo pelo valor de costume.
 */
export function RecorrentesDoMes({ recorrentes, aoMudar }: Props) {
  const [edicao, setEdicao] = useState<Edicao | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const total = recorrentes.reduce((s, r) => s + r.valor, 0)

  async function decidir(definicao: DefinicaoDeRecorrente, mensagem: string) {
    const resultado = await definirRecorrente(definicao)
    if (!resultado.ok) return setErro(resultado.mensagem)
    setErro(null)
    aoMudar(mensagem)
  }

  return (
    <section id={ID_DOS_RECORRENTES} aria-label="Recorrentes" className="scroll-mt-28 flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
      <header className="flex items-start justify-between gap-4">
        <span className="flex flex-col gap-1">
          <h3 className="flex items-center gap-2 titulo-do-cartao">
            <Repeat aria-hidden className="size-4 opacity-70" />
            Recorrentes
          </h3>
          <span className="text-sm text-texto-suave sm:text-base">
            <span className="text-xl sm:text-2xl font-semibold tracking-tight text-texto tabular-nums">{formatarMoeda(total)}</span> fixos por mês
          </span>
        </span>
        <button
          type="button"
          onClick={() => setEdicao({ novo: true })}
          className="flex shrink-0 items-center gap-2 rounded-full border border-borda px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors hover:border-primaria"
        >
          <Plus aria-hidden className="size-4 opacity-70" />
          Adicionar
        </button>
      </header>

      {recorrentes.length === 0 ? (
        <p className="text-texto-suave">Nada se repetiu todo mês com valor parecido nos últimos meses.</p>
      ) : (
        <ul className="flex flex-col">
          {recorrentes.map((r) => (
            <li key={r.descricao} aria-label={r.descricao} className="flex flex-col gap-2 border-t border-borda py-3 first:border-0">
              <span className="flex items-center gap-3">
                <span className={`icone-da-lista ${tomDaCategoria(r.categoria, r.grupo)}`}>
                  <IconeDaCategoria categoria={r.categoria} grupo={r.grupo} className="size-5 opacity-70 sm:size-4" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium" title={r.descricao}>
                    {r.descricao}
                  </span>
                  <span className="text-sm text-texto-suave">
                    {r.categoria} · <span className="hidden sm:inline">todo </span>dia {r.dia}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className="font-semibold tabular-nums">{formatarMoeda(r.valorNoMes ?? r.valor)}</span>
                  <Situacao recorrente={r} />
                </span>
                {!r.sugerido && (
                  <button type="button" aria-label={`Editar ${r.descricao}`} onClick={() => setEdicao({ novo: false, recorrente: r })} className={botaoPequeno}>
                    <Pencil aria-hidden className="size-3.5" />
                  </button>
                )}
              </span>
              {r.sugerido && (
                <span className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-primaria-suave px-2 py-0.5 text-xs font-medium text-primaria">Sugerido</span>
                  <span className="text-sm text-texto-suave">É recorrente?</span>
                  <button
                    type="button"
                    aria-label={`Confirmar ${r.descricao}`}
                    onClick={() => void decidir({ descricao: r.descricao }, `"${r.descricao}" confirmado como recorrente.`)}
                    className={botaoPequeno}
                  >
                    <Check aria-hidden className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Não é recorrente: ${r.descricao}`}
                    onClick={() => void decidir({ descricao: r.descricao, ignorada: true }, `"${r.descricao}" saiu dos recorrentes.`)}
                    className={botaoPequeno}
                  >
                    <X aria-hidden className="size-4" />
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {erro && (
        <p role="alert" className="text-saida">
          {erro}
        </p>
      )}
      {edicao && (
        <EditarRecorrente
          edicao={edicao}
          aoFechar={() => setEdicao(null)}
          aoSalvar={(mensagem) => {
            setEdicao(null)
            aoMudar(mensagem)
          }}
        />
      )}
    </section>
  )
}

function EditarRecorrente({ edicao, aoFechar, aoSalvar }: { edicao: Edicao; aoFechar: () => void; aoSalvar: (mensagem: string) => void }) {
  const atual = edicao.novo ? null : edicao.recorrente
  const [descricao, setDescricao] = useState(atual?.descricao ?? '')
  const [valor, setValor] = useState(atual ? String(atual.valor).replace('.', ',') : '')
  const [dia, setDia] = useState(atual ? String(atual.dia) : '')
  const [erro, setErro] = useState<string | null>(null)
  const id = useId()
  const titulo = atual ? 'Editar recorrente' : 'Adicionar recorrente'

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    const numero = Number(valor.replace(/\./g, '').replace(',', '.'))
    const diaDoMes = Number(dia)
    if (!descricao.trim() || !(numero > 0) || !Number.isInteger(diaDoMes) || diaDoMes < 1 || diaDoMes > 31) {
      return setErro('Informe o nome, um valor positivo e um dia de 1 a 31.')
    }
    const resultado = await definirRecorrente({ descricao: descricao.trim(), valor: numero, dia: diaDoMes })
    if (!resultado.ok) return setErro(resultado.mensagem)
    aoSalvar(atual ? `"${descricao.trim()}" atualizado.` : `"${descricao.trim()}" entrou nos recorrentes.`)
  }

  async function remover() {
    if (!atual) return
    const resultado = await removerRecorrente(atual.descricao)
    if (!resultado.ok) return setErro(resultado.mensagem)
    aoSalvar(`"${atual.descricao}" voltou a ser só sugestão, se ainda se repetir.`)
  }

  const campo = 'h-10 rounded-full border border-borda bg-fundo px-4 outline-none focus:border-primaria focus:ring-2 focus:ring-primaria/30'

  return (
    <Dialogo
      rotulo={titulo}
      aoFechar={aoFechar}
      entrada="baixo"
      className={folhaNoCelular('sm:max-w-lg')}
      cabecalho={<h2 className="text-lg font-semibold tracking-tight">{titulo}</h2>}
    >
      <form onSubmit={salvar} className="flex flex-col gap-4">
        <label className="flex flex-col gap-2" htmlFor={`${id}-descricao`}>
          <span className="text-sm text-texto-suave">Nome, como aparece no extrato</span>
          <input
            id={`${id}-descricao`}
            value={descricao}
            maxLength={200}
            disabled={!!atual}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Ex.: Aluguel"
            className={`${campo} disabled:opacity-60`}
          />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="flex flex-col gap-2" htmlFor={`${id}-valor`}>
            <span className="text-sm text-texto-suave">Valor (R$)</span>
            <input id={`${id}-valor`} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" className={campo} />
          </label>
          <label className="flex flex-col gap-2" htmlFor={`${id}-dia`}>
            <span className="text-sm text-texto-suave">Dia do mês</span>
            <input id={`${id}-dia`} inputMode="numeric" value={dia} onChange={(e) => setDia(e.target.value)} placeholder="5" className={campo} />
          </label>
        </div>
        {erro && (
          <p role="alert" className="text-saida">
            {erro}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {atual ? (
            <button type="button" onClick={() => void remover()} className="rounded-full px-4 py-2 text-sm text-texto-suave transition-colors hover:text-saida">
              Remover dos recorrentes
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="rounded-full bg-primaria px-6 py-2 font-semibold text-primaria-texto">
            Salvar
          </button>
        </div>
      </form>
    </Dialogo>
  )
}

function Situacao({ recorrente: r }: { recorrente: Recorrente }) {
  if (r.situacao === 'Paga')
    return (
      <span className="flex items-center gap-1 text-sm text-entrada">
        <Check aria-hidden className="size-3.5" />
        Paga
      </span>
    )
  if (r.situacao === 'MaisCara')
    return (
      <span className="flex items-center gap-1 text-sm text-saida">
        <TrendingUp aria-hidden className="size-3.5" />+{formatarMoeda((r.valorNoMes ?? r.valor) - r.valor)}
      </span>
    )
  return (
    <span className="flex items-center gap-1 text-sm text-texto-suave">
      <Clock aria-hidden className="size-3.5 opacity-70" />
      Dia {r.dia}
    </span>
  )
}
