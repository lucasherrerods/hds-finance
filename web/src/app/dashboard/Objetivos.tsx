import { Plus } from 'lucide-react'
import { useCallback, useEffect, useId, useState } from 'react'
import { Abas } from '../../modules/dashboard'
import { buscarObjetivos, CartaoDoObjetivo, EditarObjetivo, GuardarNoObjetivo, type Objetivo } from '../../modules/goals'
import { Dinheiro, Esqueleto, formatarMoeda } from '../../shared'
import { useDashboard } from './contextoDoDashboard'
import { CabecalhoDaSecao, SemDados } from './partes'

type Aberto = { tipo: 'novo' } | { tipo: 'editar' | 'guardar'; objetivo: Objetivo }

const abas = [
  { chave: 'andamento', rotulo: 'Em andamento' },
  { chave: 'realizados', rotulo: 'Realizados' },
]

/** Só na conta: as metas de dinheiro que a pessoa cria. Ficam à parte das somas do mês. */
export function Objetivos() {
  const { avisar } = useDashboard()
  const [objetivos, setObjetivos] = useState<Objetivo[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aba, setAba] = useState('andamento')
  const [aberto, setAberto] = useState<Aberto | null>(null)
  const idDoPainel = useId()

  const buscar = useCallback(async () => {
    const resultado = await buscarObjetivos()
    if (resultado.ok) setObjetivos(resultado.objetivos)
    setErro(resultado.ok ? null : resultado.mensagem)
  }, [])

  useEffect(() => {
    void buscar()
  }, [buscar])

  const aoSalvar = (mensagem: string) => {
    setAberto(null)
    avisar?.(mensagem)
    void buscar()
  }

  const daAba = (objetivos ?? []).filter((o) => o.realizado === (aba === 'realizados'))
  const guardado = (objetivos ?? []).filter((o) => !o.realizado).reduce((soma, o) => soma + o.guardado, 0)
  const vazio = objetivos?.length === 0

  return (
    <>
      <CabecalhoDaSecao
        sobretitulo="Metas"
        titulo="Objetivos"
        descricao="O que você quer juntar, quanto já guardou e se chega no prazo."
        acoes={
          <button
            type="button"
            onClick={() => setAberto({ tipo: 'novo' })}
            aria-label="Novo objetivo"
            className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-primaria font-semibold text-primaria-texto transition-opacity hover:opacity-90 sm:px-4"
          >
            <Plus aria-hidden className="size-5" />
            <span className="hidden sm:inline">Novo objetivo</span>
          </button>
        }
      />
      <div className="azul faixa faixa-final encosta flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <p className="flex flex-col">
          <span className="text-sm text-texto-suave">Guardado nos que estão em andamento</span>
          <span className="text-4xl font-bold tracking-[-0.03em] tabular-nums"><Dinheiro>{objetivos ? formatarMoeda(guardado) : '…'}</Dinheiro></span>
        </p>
        <Abas rotulo="Situação dos objetivos" abas={abas} selecionada={aba} aoSelecionar={setAba} idDoPainel={idDoPainel} />
      </div>
      <div id={idDoPainel} role="tabpanel" aria-label={abas.find((a) => a.chave === aba)!.rotulo} className="flex flex-col gap-4">
        {erro && (
          <p role="alert" className="text-saida">
            {erro}{' '}
            <button type="button" onClick={() => void buscar()} className="font-medium underline underline-offset-4">
              Tentar de novo
            </button>
          </p>
        )}
        {!objetivos && !erro && <Esqueleto className="h-64 rounded-2xl" />}
        {objetivos && daAba.length === 0 && (
          <SemDados>
            {aba === 'realizados'
              ? 'Quando um objetivo chegar à meta, ele aparece aqui.'
              : vazio
                ? 'Nenhum objetivo ainda. Comece por um: uma viagem, a reserva de emergência, um notebook.'
                : 'Nenhum objetivo em andamento.'}
          </SemDados>
        )}
        {daAba.length > 0 && (
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-6 md:grid-cols-2 xl:grid-cols-3">
            {daAba.map((o) => (
              <CartaoDoObjetivo
                key={o.id}
                objetivo={o}
                aoGuardar={() => setAberto({ tipo: 'guardar', objetivo: o })}
                aoEditar={() => setAberto({ tipo: 'editar', objetivo: o })}
              />
            ))}
          </ul>
        )}
      </div>
      {aberto?.tipo === 'guardar' && <GuardarNoObjetivo objetivo={aberto.objetivo} aoFechar={() => setAberto(null)} aoSalvar={aoSalvar} />}
      {(aberto?.tipo === 'novo' || aberto?.tipo === 'editar') && (
        <EditarObjetivo objetivo={aberto.tipo === 'editar' ? aberto.objetivo : undefined} aoFechar={() => setAberto(null)} aoSalvar={aoSalvar} />
      )}
    </>
  )
}
