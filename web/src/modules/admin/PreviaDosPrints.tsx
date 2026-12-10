import { Images, Pencil, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Dialogo, folhaNoCelular, formatarData, formatarMoeda } from '../../shared'
import { registrarFaturaAberta } from './api'
import { juntarPrints, lerValor, type CompraLida } from './comprasDosPrints'
import { lerImagens } from './lerImagem'

type Props = {
  imagens: File[]
  aoGuardar: (mensagem: string) => void
  aoFechar: () => void
}

/** O valor fica como texto enquanto a pessoa digita. */
type Linha = { id: number; incluir: boolean; editando: boolean; data: string; descricao: string; valor: string; estorno: boolean; parcela: string | null; conferir: boolean }

type Estado =
  | { tipo: 'lendo'; lidas: number }
  | { tipo: 'erro'; mensagem: string }
  | { tipo: 'pronto'; buracos: number; comecoCortado: boolean }

const campo = 'w-full min-w-0 rounded-lg border border-borda bg-fundo px-4 py-2 outline-none focus-visible:border-primaria'
const semNada = 'Não encontramos compras nesses prints. Envie a tela da fatura aberta do Inter, com a data e o valor aparecendo.'
const numero = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 })

function hojeEmIso() {
  const agora = new Date()
  return [agora.getFullYear(), String(agora.getMonth() + 1).padStart(2, '0'), String(agora.getDate()).padStart(2, '0')].join('-')
}

const paraLinha = (c: CompraLida, id: number): Linha => ({
  id,
  incluir: true,
  editando: c.conferir,
  data: c.data ?? '',
  descricao: c.descricao,
  valor: c.valor === null ? '' : numero.format(c.valor),
  estorno: c.estorno,
  parcela: c.parcela,
  conferir: c.conferir,
})

const completa = (l: Linha) => l.data !== '' && l.descricao.trim() !== '' && lerValor(l.valor) !== null
const comSinal = (l: Linha) => (lerValor(l.valor) ?? 0) * (l.estorno ? 1 : -1)

/** Lê os prints da fatura aberta e mostra as compras para conferir: nada é guardado antes de a pessoa confirmar. */
export function PreviaDosPrints({ imagens, aoGuardar, aoFechar }: Props) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'lendo', lidas: 0 })
  const [linhas, setLinhas] = useState<Linha[]>([])
  const [guardando, setGuardando] = useState(false)
  const [falha, setFalha] = useState('')

  useEffect(() => {
    let ativo = true
    lerImagens(imagens, (lidas) => ativo && setEstado({ tipo: 'lendo', lidas })).then(
      (textos) => {
        if (!ativo) return
        const { compras, ...avisos } = juntarPrints(textos, hojeEmIso())
        setLinhas(compras.map(paraLinha))
        setEstado(compras.length > 0 ? { tipo: 'pronto', ...avisos } : { tipo: 'erro', mensagem: semNada })
      },
      () => ativo && setEstado({ tipo: 'erro', mensagem: 'Não foi possível ler os prints neste navegador. Tente de novo.' }),
    )
    return () => {
      ativo = false
    }
  }, [imagens])

  const mudar = (id: number, mudanca: Partial<Linha>) => setLinhas((atuais) => atuais.map((l) => (l.id === id ? { ...l, ...mudanca } : l)))
  const escolhidas = linhas.filter((l) => l.incluir)
  const incompletas = escolhidas.filter((l) => !completa(l)).length
  const total = -escolhidas.reduce((soma, l) => soma + comSinal(l), 0)

  async function guardar() {
    setGuardando(true)
    setFalha('')
    const resultado = await registrarFaturaAberta(
      escolhidas.map((l) => ({ data: l.data, descricao: [l.descricao.trim(), l.parcela].filter(Boolean).join(' '), valor: comSinal(l) })),
    )
    setGuardando(false)
    if (!resultado.ok) return setFalha(resultado.mensagem)
    const { transacoesNovas: novas, duplicadas } = resultado
    aoGuardar(`${novas} ${novas === 1 ? 'compra nova' : 'compras novas'} da fatura aberta, ${duplicadas} já ${duplicadas === 1 ? 'existia' : 'existiam'}.`)
    aoFechar()
  }

  return (
    <Dialogo
      rotulo="Fatura aberta"
      aoFechar={aoFechar}
      entrada="baixo"
      className={`text-left text-base ${folhaNoCelular('sm:max-w-2xl')}`}
      cabecalho={
        <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <Images aria-hidden className="size-5 text-primaria" />
          Fatura aberta do Inter
        </h2>
      }
    >
      {estado.tipo === 'lendo' && (
        <p role="status" className="text-texto-suave">
          Lendo os prints no seu aparelho… {estado.lidas} de {imagens.length}. As imagens não são enviadas.
        </p>
      )}
      {estado.tipo === 'erro' && (
        <p role="alert" className="text-saida">
          {estado.mensagem}
        </p>
      )}
      {estado.tipo === 'pronto' && (
        <>
          <p className="max-w-[60ch] text-texto-suave">
            Confira antes de guardar. As compras entram como "a confirmar" e dão lugar às oficiais quando você incluir a fatura fechada.
          </p>
          {estado.comecoCortado && (
            <p role="alert" className="flex gap-2">
              <TriangleAlert aria-hidden className="mt-1 size-4 shrink-0 text-saida" />
              A primeira compra está cortada no alto do print e ficou de fora. Inclua também o print de cima.
            </p>
          )}
          {estado.buracos > 0 && (
            <p role="alert" className="flex gap-2">
              <TriangleAlert aria-hidden className="mt-1 size-4 shrink-0 text-saida" />
              Alguns prints não têm compra em comum, então pode faltar alguma entre eles. Role deixando uma compra inteira repetida.
            </p>
          )}
          <ul className="flex flex-col divide-y divide-borda">
            {linhas.map((l, i) => (
              <li key={l.id} className="flex items-start gap-4 py-4">
                <input
                  type="checkbox"
                  checked={l.incluir}
                  onChange={(e) => mudar(l.id, { incluir: e.target.checked })}
                  aria-label={`Incluir ${l.descricao || `compra ${i + 1}`}`}
                  className="mt-1 size-5 shrink-0 accent-primaria"
                />
                {l.editando ? (
                  <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                    {l.conferir && <p className="text-sm text-texto-suave sm:col-span-2">Confira com a tela do banco.</p>}
                    <input aria-label="Loja" placeholder="Loja" maxLength={100} value={l.descricao} onChange={(e) => mudar(l.id, { descricao: e.target.value })} className={`${campo} sm:col-span-2`} />
                    <input aria-label="Data da compra" type="date" max={hojeEmIso()} value={l.data} onChange={(e) => mudar(l.id, { data: e.target.value })} className={campo} />
                    <input aria-label="Valor" placeholder="0,00" inputMode="decimal" value={l.valor} onChange={(e) => mudar(l.id, { valor: e.target.value })} className={campo} />
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={l.estorno} onChange={(e) => mudar(l.id, { estorno: e.target.checked })} className="size-4 accent-primaria" />
                      É um estorno
                    </label>
                    {l.parcela && <span className="text-sm text-texto-suave">{l.parcela}</span>}
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="break-words">{l.descricao}</p>
                      <p className="text-sm text-texto-suave">{[formatarData(l.data), l.parcela].filter(Boolean).join(' · ')}</p>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {l.estorno ? '+' : '−'}
                      {formatarMoeda(lerValor(l.valor) ?? 0)}
                    </span>
                    <button
                      type="button"
                      aria-label={`Corrigir ${l.descricao}`}
                      onClick={() => mudar(l.id, { editando: true })}
                      className="shrink-0 rounded-full p-1 text-texto-suave hover:text-texto"
                    >
                      <Pencil aria-hidden className="size-4" />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
          <p>
            Total: <strong className="tabular-nums">{formatarMoeda(total)}</strong>{' '}
            <span className="text-texto-suave">Compare com o da fatura no app do Inter.</span>
          </p>
          {(falha || incompletas > 0) && (
            <p role="alert" className="text-sm text-saida">
              {falha || 'Complete ou desmarque as compras sem loja, data ou valor.'}
            </p>
          )}
          <button
            type="button"
            disabled={guardando || escolhidas.length === 0 || incompletas > 0}
            onClick={() => void guardar()}
            className="self-start rounded-full bg-primaria px-6 py-3 font-semibold text-primaria-texto disabled:opacity-50"
          >
            {guardando ? 'Guardando…' : `Guardar ${escolhidas.length} ${escolhidas.length === 1 ? 'compra' : 'compras'}`}
          </button>
        </>
      )}
    </Dialogo>
  )
}
