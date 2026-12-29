import { Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Esqueleto, formatarData, formatarMoeda, formatarPercentual } from '../../shared'
import { apagarPlano, buscarPlanos, type ItemDoPlano, type PlanosAcompanhados } from './api'

/** O que a pessoa decidiu em cada mês, com o preço do dia e o de hoje lado a lado. */
export function PlanosGuardados() {
  const [lidos, setLidos] = useState<PlanosAcompanhados | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const buscar = useCallback(async () => {
    const r = await buscarPlanos()
    if (r.ok) setLidos(r.dados)
    setErro(r.ok ? null : r.mensagem)
  }, [])

  useEffect(() => {
    void buscar()
  }, [buscar])

  async function apagar(id: number, data: string) {
    if (!window.confirm(`Apagar o plano de ${formatarData(data)}? Não dá para desfazer.`)) return
    const r = await apagarPlano(id)
    if (r.ok) void buscar()
    else setErro(r.mensagem)
  }

  return (
    <div className="flex flex-col gap-4">
      {erro && (
        <p role="alert" className="text-saida">
          {erro}
        </p>
      )}
      {!lidos && !erro && <Esqueleto className="h-64 rounded-2xl" />}
      {lidos?.planos.length === 0 && <p className="text-texto-suave">Nenhum plano guardado ainda.</p>}
      {lidos && lidos.planos.length > 0 && (
        <ul className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-6 lg:grid-cols-2">
          {lidos.planos.map((p) => (
            <li key={p.id} aria-label={`Plano de ${formatarData(p.data)}`} className="flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
              <div className="flex items-center gap-4">
                <h3 className="flex-1 font-semibold">{formatarData(p.data)}</h3>
                <span className="font-semibold tabular-nums">{formatarMoeda(p.aporte)}</span>
                <button
                  type="button"
                  aria-label={`Apagar o plano de ${formatarData(p.data)}`}
                  onClick={() => void apagar(p.id, p.data)}
                  className="grid size-10 place-items-center rounded-full text-texto-suave transition-colors hover:text-saida"
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              </div>
              {p.motivo && <p className="max-w-[60ch] break-words whitespace-pre-line text-texto-suave">{p.motivo}</p>}
              <ul className="flex flex-col">
                {p.itens.map((i, n) => (
                  <li key={n} className="flex items-start justify-between gap-4 border-t border-borda py-2">
                    <span className="flex min-w-0 flex-col">
                      <span className="wrap-anywhere" title={i.nome}>
                        {i.codigo ?? i.nome}
                      </span>
                      <span className="text-sm text-texto-suave tabular-nums">{detalhe(i, i.codigo ? lidos.precosDeHoje[i.codigo] : undefined)}</span>
                    </span>
                    <span className="whitespace-nowrap tabular-nums">{formatarMoeda(i.valor)}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function detalhe({ quantidade, preco }: ItemDoPlano, hoje: number | undefined) {
  if (preco === null) return null
  const compra = `${quantidade} × ${formatarMoeda(preco)}`
  return hoje === undefined ? compra : `${compra} · hoje ${formatarMoeda(hoje)} (${formatarPercentual((hoje / preco - 1) * 100)})`
}
