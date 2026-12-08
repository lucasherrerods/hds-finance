import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatarMoedaCompacta, formatarMoedaComSinal } from '../../shared'
import type { ResumoMensal } from '../import'
import { Cartao } from './Cartao'
import { mesesParaATela, useGraficoCompacto } from './graficoCompacto'
import { dadosDeEntradasESaidas } from './dadosDosGraficos'
import { eixoDosGraficos } from './estiloDosGraficos'
import { CaixaDaDica, TabelaAcessivel, type PropsDaDica } from './partesDosGraficos'

type Props = { meses: ResumoMensal[] }

export function GraficosDoPeriodo({ meses }: Props) {
  const { pequena, eixoY, margem } = useGraficoCompacto()
  if (meses.length < 2) return null

  const fluxo = dadosDeEntradasESaidas(meses)

  return (
    <Cartao titulo="Entradas x saídas por mês">
      <ResponsiveContainer width="100%" height={280}>
        <ComposedChart data={mesesParaATela(fluxo, pequena)} barGap={4} margin={margem}>
          <CartesianGrid vertical={false} stroke="var(--color-borda)" />
          <XAxis dataKey="rotulo" {...eixoDosGraficos} />
          <YAxis tickFormatter={formatarMoedaCompacta} {...eixoY} {...eixoDosGraficos} />
          <Tooltip content={(props) => <DicaDeFluxo {...props} />} cursor={{ fill: 'var(--color-fundo)' }} />
          <Legend formatter={(nome: string) => <span className="text-texto-suave">{nome}</span>} />
          <Bar dataKey="entradas" name="Entradas (+)" fill="var(--color-entrada)" radius={[8, 8, 2, 2]} maxBarSize={28} />
          <Bar dataKey="saidas" name="Saídas (−)" fill="var(--color-saida)" radius={[8, 8, 2, 2]} maxBarSize={28} />
          <Line
            dataKey="mediaDasSaidas"
            name="Média das saídas (3 meses)"
            type="monotone"
            stroke="var(--color-texto)"
            strokeWidth={2}
            strokeDasharray="6 4"
            dot={false}
            connectNulls
          />
        </ComposedChart>
      </ResponsiveContainer>
      <TabelaAcessivel
        titulo="Entradas e saídas por mês"
        colunas={['Mês', 'Entradas', 'Saídas', 'Média das saídas (3 meses)']}
        linhas={fluxo.map((p) => [
          p.rotulo,
          formatarMoedaComSinal(p.entradas, 'entrada'),
          formatarMoedaComSinal(p.saidas, 'saida'),
          p.mediaDasSaidas === undefined ? '—' : formatarMoedaComSinal(p.mediaDasSaidas, 'saida'),
        ])}
      />
    </Cartao>
  )
}

function DicaDeFluxo({ active, payload, label }: PropsDaDica) {
  if (!active || !payload?.length) return null
  const [entradas, saidas, media] = payload.map((p) => Number(p.value))
  return (
    <CaixaDaDica titulo={label}>
      <span className="text-entrada">Entradas {formatarMoedaComSinal(entradas, 'entrada')}</span>
      <span className="text-saida">Saídas {formatarMoedaComSinal(saidas, 'saida')}</span>
      {payload.length > 2 && <span className="text-texto-suave">Média 3 meses {formatarMoedaComSinal(media, 'saida')}</span>}
    </CaixaDaDica>
  )
}
