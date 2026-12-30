import { ChevronLeft, ChevronRight, CreditCard } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Dinheiro, Seletor, formatarMes, formatarMesCurto, formatarMoeda, IconeDoBanco, nomeDoBanco, type NomeDoBanco } from '../../shared'
import { Cartao } from './Cartao'
import { DetalheDaFatura } from './DetalheDaFatura'
import { bancoDaFatura, chaveDaFatura, janelaDeFaturas, mesDaFatura, textoDoVencimento, ultimaDeCadaBanco, valorDaFatura, vizinhasDaFatura, type Fatura } from './faturas'
import { Seta } from './Seta'
import { Situacao } from './Situacao'

type Props = {
  faturas: Fatura[]
  /** O gasto do mês contra o limite, que só a conta tem. */
  limite?: ReactNode
}

/** A fatura mais nova em destaque, um cartão por banco e o gráfico das faturas. Cada uma abre num painel lateral. */
export function FaturasDoCartao({ faturas, limite }: Props) {
  const [aberta, setAberta] = useState<string | null>(null)
  const abrir = (f: Fatura) => setAberta(chaveDaFatura(f))
  const cartoes = ultimaDeCadaBanco(faturas)
  const emDetalhe = faturas.find((f) => chaveDaFatura(f) === aberta)
  const maisNova = faturas[0]
  if (!maisNova) return null

  return (
    <div className="flex flex-col gap-4 sm:gap-8">
      <section
        aria-label="Fatura mais recente"
        className="flex flex-col items-center gap-2 pt-4 text-center azul faixa faixa-final encosta sm:grid sm:grid-cols-[1fr_auto] sm:items-end sm:gap-x-6 sm:text-left"
      >
        <span className="flex items-center gap-2 text-texto-suave">
          <CreditCard aria-hidden className="size-4 opacity-70" />
          Fatura mais recente
        </span>
        <span className="text-4xl leading-tight font-bold tracking-[-0.03em] tabular-nums sm:col-start-1 sm:text-6xl sm:row-start-2">
          <Dinheiro>{formatarMoeda(valorDaFatura(maisNova))}</Dinheiro>
        </span>
        <span className="text-texto-suave sm:col-start-2 sm:row-start-2 sm:pb-1">{textoDoVencimento(maisNova)}</span>
        <Situacao fatura={maisNova} />
      </section>

      <section aria-label="Seus cartões" className="flex flex-col gap-4">
        <h2 className="font-semibold">
          Seus cartões <span className="font-normal text-texto-suave">({cartoes.length})</span>
        </h2>
        <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap">
          {cartoes.map((f) => (
            <CartaoDoBanco key={bancoDaFatura(f)} fatura={f} quantas={faturas.filter((o) => bancoDaFatura(o) === bancoDaFatura(f)).length} aoAbrir={() => abrir(f)} />
          ))}
          {limite && <div className="grid sm:min-w-72 sm:flex-1">{limite}</div>}
        </div>
      </section>

      <GraficoDeFaturas faturas={faturas} bancos={cartoes.map(bancoDaFatura)} aberta={aberta} aoAbrir={abrir} />

      {emDetalhe && <DetalheDaFatura fatura={emDetalhe} {...vizinhasDaFatura(faturas, emDetalhe)} aoAbrir={abrir} aoFechar={() => setAberta(null)} />}
    </div>
  )
}

/** Desenhado como o cartão de verdade, nas proporções dele, com a última fatura. Sem número nem nome: o site não guarda nenhum dos dois. */
function CartaoDoBanco({ fatura, quantas, aoAbrir }: { fatura: Fatura; quantas: number; aoAbrir: () => void }) {
  const banco = bancoDaFatura(fatura)
  return (
    <button
      type="button"
      onClick={aoAbrir}
      className="relative isolate flex aspect-[1.586] w-full max-w-md shrink-0 flex-col justify-between gap-4 overflow-hidden rounded-2xl p-5 text-left grafite transition-transform hover:-translate-y-0.5 sm:p-6"
    >
      <span aria-hidden className="absolute -right-16 -bottom-28 -z-10 size-72 rounded-full bg-superficie" />
      <span className="flex items-start justify-between gap-4">
        <span className="flex flex-col">
          <span className="font-semibold">Cartão {nomeDoBanco(banco)}</span>
          <span className="text-sm text-texto-suave">{quantas === 1 ? '1 fatura incluída' : `${quantas} faturas incluídas`}</span>
        </span>
        <IconeDoBanco banco={banco} />
      </span>
      <span className="flex flex-col">
        <span className="text-sm text-texto-suave">{fatura.aberta ? 'Fatura aberta' : 'Última fatura'}</span>
        <span className="text-3xl font-bold tracking-tight tabular-nums">
          <Dinheiro>{formatarMoeda(valorDaFatura(fatura))}</Dinheiro>
        </span>
      </span>
      <span className="flex flex-wrap items-center justify-between gap-2 text-sm text-texto-suave">
        {textoDoVencimento(fatura)}
        <Situacao fatura={fatura} />
      </span>
    </button>
  )
}

type GraficoProps = { faturas: Fatura[]; bancos: NomeDoBanco[]; aberta: string | null; aoAbrir: (f: Fatura) => void }

function GraficoDeFaturas({ faturas, bancos, aberta, aoAbrir }: GraficoProps) {
  const [escolhido, setEscolhido] = useState(bancos[0])
  const [pagina, setPagina] = useState(0)
  const banco = bancos.includes(escolhido) ? escolhido : bancos[0]
  const doBanco = faturas.filter((f) => bancoDaFatura(f) === banco)
  const janela = janelaDeFaturas(doBanco, pagina)
  const maior = Math.max(1, ...janela.faturas.map(valorDaFatura))
  const mesCurto = (f: Fatura) => formatarMesCurto(...(mesDaFatura(f).slice(0, 2) as [number, number]))
  const [primeira, ultima] = [janela.faturas.at(0), janela.faturas.at(-1)]

  return (
    <Cartao titulo="Faturas">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {bancos.length > 1 ? (
          <Seletor
            rotulo="Cartão do gráfico"
            valor={banco}
            opcoes={bancos.map((b) => ({ valor: b, rotulo: b }))}
            aoMudar={(b) => {
              setEscolhido(b as NomeDoBanco)
              setPagina(0)
            }}
          />
        ) : (
          <span />
        )}
        <div className="flex items-center gap-1">
          <Seta rotulo="Faturas anteriores" icone={ChevronLeft} ativa={janela.temAntes} aoClicar={() => setPagina(pagina + 1)} />
          <span className="min-w-36 text-center tabular-nums">{primeira && ultima && (primeira === ultima ? mesCurto(primeira) : `${mesCurto(primeira)} – ${mesCurto(ultima)}`)}</span>
          <Seta rotulo="Faturas seguintes" icone={ChevronRight} ativa={janela.temDepois} aoClicar={() => setPagina(pagina - 1)} />
        </div>
      </div>

      <ul aria-label="Faturas do período" className="grid grid-cols-6 gap-2 sm:gap-4">
        {janela.faturas.map((f) => {
          const [ano, mes] = mesDaFatura(f)
          const chave = chaveDaFatura(f)
          return (
            <li key={chave} className="min-w-0">
              <button
                type="button"
                aria-label={`Fatura de ${formatarMes(ano, mes)}, ${formatarMoeda(valorDaFatura(f))}`}
                onClick={() => aoAbrir(f)}
                className="group flex w-full flex-col items-center gap-2 rounded-xl py-2"
              >
                <span className="flex h-48 w-full flex-col items-center justify-end gap-2">
                  <span className="hidden text-sm whitespace-nowrap text-texto-suave tabular-nums md:inline">{formatarMoeda(valorDaFatura(f))}</span>
                  <span
                    className={`w-full max-w-20 rounded-lg transition-colors ${
                      chave === aberta || f === doBanco[0] ? 'bg-primaria' : 'bg-primaria/25 group-hover:bg-primaria/50'
                    }`}
                    style={{ height: `${Math.max(2, (valorDaFatura(f) / maior) * 80)}%` }}
                  />
                </span>
                <span className="text-sm text-texto-suave">{mesCurto(f)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </Cartao>
  )
}
