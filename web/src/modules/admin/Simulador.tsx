import { FlaskConical } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatarMesCurto, formatarMoeda, formatarMoedaCompacta } from '../../shared'
import { eixoDosGraficos } from '../dashboard'
import { simular, type Recorrente, type Simulacao } from './api'

const campo = 'w-full rounded-xl border border-borda bg-fundo px-4 py-2 text-base tabular-nums'
const numero = (texto: string) => Math.max(0, Number(texto.replace(',', '.')) || 0)

/** "E se": cortar um gasto, fazer uma compra à vista ou parcelada, e ver o que sobra nos próximos meses. */
export function Simulador({ recorrentes }: { recorrentes: Recorrente[] }) {
  const [corte, setCorte] = useState('')
  const [aVista, setAVista] = useState('')
  const [parcelada, setParcelada] = useState('')
  const [parcelas, setParcelas] = useState('')
  const [cortadas, setCortadas] = useState<string[]>([])
  const [resultado, setResultado] = useState<Simulacao | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const confirmadas = recorrentes.filter((r) => !r.sugerido)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setOcupado(true)
    setErro(null)
    const resposta = await simular({
      cortePorMes: numero(corte),
      compraAVista: numero(aVista),
      compraParcelada: numero(parcelada),
      parcelas: Math.round(numero(parcelas)),
      cortarRecorrentes: cortadas,
    })
    setOcupado(false)
    if (resposta.ok) setResultado(resposta.simulacao)
    else setErro(resposta.mensagem)
  }

  const alternar = (descricao: string) =>
    setCortadas((atuais) => (atuais.includes(descricao) ? atuais.filter((d) => d !== descricao) : [...atuais, descricao]))

  return (
    <section aria-label="E se" className="flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
      <h3 className="flex items-center gap-2 text-sm font-medium tracking-wider text-texto-suave uppercase">
        <FlaskConical aria-hidden className="size-4 opacity-70" />E se…
      </h3>
      <p className="max-w-[60ch] text-texto-suave">Teste uma mudança e veja quanto sobraria nos próximos meses, partindo do que costuma sobrar hoje.</p>

      <form onSubmit={(e) => void enviar(e)} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Campo rotulo="Cortar por mês (R$)" valor={corte} aoMudar={setCorte} />
          <Campo rotulo="Compra à vista (R$)" valor={aVista} aoMudar={setAVista} />
          <Campo rotulo="Compra parcelada (R$)" valor={parcelada} aoMudar={setParcelada} />
          <Campo rotulo="Parcelas" valor={parcelas} aoMudar={setParcelas} inteiro />
        </div>
        {confirmadas.length > 0 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm text-texto-suave">Cancelar recorrentes</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {confirmadas.map((r) => (
                <label key={r.descricao} className="flex items-center gap-2">
                  <input type="checkbox" checked={cortadas.includes(r.descricao)} onChange={() => alternar(r.descricao)} className="size-4 accent-primaria" />
                  <span className="break-words">{r.descricao}</span>
                  <span className="text-sm text-texto-suave tabular-nums">{formatarMoeda(r.valor)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <button type="submit" disabled={ocupado} className="self-start rounded-full border border-borda bg-superficie px-6 py-3 font-medium transition-colors hover:border-primaria disabled:opacity-50">
          {ocupado ? 'Simulando…' : 'Simular'}
        </button>
      </form>

      {erro && (
        <p role="alert" className="text-saida">
          {erro}
        </p>
      )}
      {resultado && <ResultadoDaSimulacao simulacao={resultado} />}
    </section>
  )
}

function ResultadoDaSimulacao({ simulacao }: { simulacao: Simulacao }) {
  const ultimo = simulacao.pontos.at(-1)
  if (!ultimo) return null
  const diferenca = ultimo.simulado - ultimo.atual
  const pontos = simulacao.pontos.map((p) => ({ ...p, rotulo: formatarMesCurto(p.ano, p.mes) }))

  return (
    <div className="flex flex-col gap-4">
      <p className="text-lg">
        Em {simulacao.pontos.length} meses, você teria{' '}
        <strong className={diferenca >= 0 ? 'text-entrada' : 'text-saida'}>
          {diferenca >= 0 ? '+' : '−'}
          {formatarMoeda(Math.abs(diferenca))}
        </strong>{' '}
        {diferenca >= 0 ? 'a mais' : 'a menos'}: {formatarMoeda(ultimo.simulado)} acumulados, contra {formatarMoeda(ultimo.atual)} no ritmo de hoje.
      </p>
      <p className="text-sm text-texto-suave">Hoje costuma sobrar {formatarMoeda(simulacao.sobraDeCostume)} por mês (a mediana dos últimos meses fechados).</p>
      <div aria-hidden>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={pontos} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--color-borda)" />
            <XAxis dataKey="rotulo" {...eixoDosGraficos} />
            <YAxis tickFormatter={formatarMoedaCompacta} width={64} {...eixoDosGraficos} />
            <Tooltip formatter={(v) => formatarMoeda(Number(v))} contentStyle={{ background: 'var(--color-superficie)', border: '1px solid var(--color-borda)', borderRadius: 12 }} />
            <Legend formatter={(nome: string) => <span className="text-texto-suave">{nome}</span>} />
            <Line dataKey="atual" name="No ritmo de hoje" stroke="var(--color-texto-suave)" strokeWidth={2} strokeDasharray="6 4" dot={false} />
            <Line dataKey="simulado" name="Com a mudança" stroke="var(--color-grafico-1)" strokeWidth={3} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

function Campo({ rotulo, valor, aoMudar, inteiro = false }: { rotulo: string; valor: string; aoMudar: (v: string) => void; inteiro?: boolean }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-sm text-texto-suave">{rotulo}</span>
      <input inputMode={inteiro ? 'numeric' : 'decimal'} value={valor} onChange={(e) => aoMudar(e.target.value)} placeholder="0" className={campo} />
    </label>
  )
}
