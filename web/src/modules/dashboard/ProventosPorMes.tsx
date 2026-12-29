import { Coins } from 'lucide-react'
import { useId, useState } from 'react'
import { formatarData, formatarMoeda, useTelaPequena } from '../../shared'
import type { Carteira } from '../import'
import { Abas } from './Abas'
import { MESES_NO_CELULAR } from './graficoCompacto'
import { serieDeProventos, type VisaoDosProventos } from './investimentos'

const visoes: { chave: VisaoDosProventos; rotulo: string }[] = [
  { chave: 'mes', rotulo: 'Mês' },
  { chave: 'ano', rotulo: 'Ano' },
]

// No celular, seis barras com "R$" não cabem lado a lado.
const semSimbolo = (valor: number) => formatarMoeda(valor).replace(/^R\$\s/, '')

function mostrarOFim(faixa: HTMLDivElement | null) {
  if (faixa) faixa.scrollLeft = faixa.scrollWidth
}

type Props = { proventos: Carteira['proventos']; referencia: { ano: number; mes: number } }

/** Os proventos em barras, por mês ou por ano. Tocar numa barra mostra embaixo o que cada ativo pagou nela. */
export function ProventosPorMes({ proventos, referencia }: Props) {
  const [visao, setVisao] = useState<VisaoDosProventos>('mes')
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const pequena = useTelaPequena()
  const idDoPainel = useId()

  const serie = serieDeProventos(proventos, visao, referencia, pequena ? MESES_NO_CELULAR : 12)
  const maior = Math.max(...serie.map((p) => p.total))
  const atual = serie.find((p) => p.chave === escolhida) ?? serie[serie.length - 1]

  return (
    <section aria-label="Proventos" className="flex min-w-0 flex-col gap-6 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="titulo-do-cartao">Proventos</h2>
        {proventos.length > 0 && (
          <Abas
            rotulo="Ver proventos por"
            abas={visoes}
            selecionada={visao}
            aoSelecionar={(chave) => {
              setVisao(chave as VisaoDosProventos)
              setEscolhida(null)
            }}
            idDoPainel={idDoPainel}
          />
        )}
      </div>

      {proventos.length === 0 ? (
        <p className="text-texto-suave">Nenhum rendimento ou dividendo da B3 neste extrato.</p>
      ) : (
        <div id={idDoPainel} role="tabpanel" className="flex min-w-0 flex-col gap-6">
          {/* Se não couber, abre no período mais recente. */}
          <div key={visao} ref={mostrarOFim} className="overflow-x-auto">
            <ul className="flex min-w-fit items-end gap-2 border-b border-borda sm:gap-4">
              {serie.map((p) => {
                const ativa = p.chave === atual.chave
                return (
                  <li key={p.chave} className="min-w-10 flex-1">
                    <button
                      type="button"
                      aria-pressed={ativa}
                      aria-label={`${p.rotulo}: ${formatarMoeda(p.total)}`}
                      onClick={() => setEscolhida(p.chave)}
                      className="group flex w-full flex-col items-center gap-2 text-sm"
                    >
                      <span className="flex h-48 w-full flex-col items-center justify-end gap-2 sm:h-56">
                        <span className={`whitespace-nowrap tabular-nums ${ativa ? 'font-semibold' : 'text-texto-suave'}`}>{pequena ? semSimbolo(p.total) : formatarMoeda(p.total)}</span>
                        <span
                          aria-hidden
                          className={`w-full max-w-20 rounded-t-lg bg-primaria transition-opacity ${ativa ? '' : 'opacity-40 group-hover:opacity-70'}`}
                          style={{ height: p.total > 0 ? `${Math.max((p.total / maior) * 80, 1)}%` : '1px' }}
                        />
                      </span>
                      <span className={`pb-2 whitespace-nowrap ${ativa ? 'font-semibold' : 'text-texto-suave'}`}>{p.rotulo}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          <div aria-live="polite" className="flex flex-col gap-2">
            <p className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-2 text-texto-suave">
                <Coins aria-hidden className="size-4 opacity-70" />
                Recebido em {atual.rotulo}
              </span>
              <span className="text-lg font-semibold tracking-tight text-entrada tabular-nums sm:text-2xl">{formatarMoeda(atual.total)}</span>
            </p>
            {atual.itens.length === 0 ? (
              <p className="text-texto-suave">Nenhum provento nesse período.</p>
            ) : (
              <ul className="flex flex-col">
                {atual.itens.map((p, i) => (
                  <li key={`${p.data}-${p.ativo}-${i}`} className="flex items-center justify-between gap-4 border-b border-borda py-3 last:border-0">
                    <span className="flex flex-col">
                      <span className="font-medium">{p.ativo}</span>
                      <span className="text-sm text-texto-suave">{formatarData(p.data)}</span>
                    </span>
                    <span className="font-semibold whitespace-nowrap tabular-nums">{formatarMoeda(p.valor)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
