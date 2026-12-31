import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { corDoLugar, formatarMesCurto, formatarMoeda, formatarMoedaCompacta, formatarMoedaComSinal } from '../../shared'
import type { ResumoMensal } from '../import'
import { Cartao } from './Cartao'
import { mesesParaATela, useGraficoCompacto } from './graficoCompacto'
import { dadosDeEntradasESaidas, MESES_NO_GRAFICO } from './dadosDosGraficos'
import { gruposPorMes } from './evolucao'
import { eixoDosGraficos } from './estiloDosGraficos'
import { CaixaDaDica, TabelaAcessivel, type PropsDaDica } from './partesDosGraficos'

type Props = { meses: ResumoMensal[] }

export function GraficosDoPeriodo({ meses }: Props) {
  const { pequena, eixoY, margem } = useGraficoCompacto()
  if (meses.length < 2) return null

  const fluxo = dadosDeEntradasESaidas(meses)

  return (
    <>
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
      <GruposMesAMes meses={meses.slice(-MESES_NO_GRAFICO)} />
    </>
  )
}

/** As saídas de cada mês divididas por grupo: mostra qual deles puxou o mês para cima. */
function GruposMesAMes({ meses }: Props) {
  const { pequena, eixoY, margem } = useGraficoCompacto()
  const { grupos, meses: porMes } = gruposPorMes(meses)
  if (grupos.length === 0) return null
  const dados = porMes.map((m) => ({ rotulo: formatarMesCurto(m.ano, m.mes), valores: m.valores }))

  return (
    <Cartao titulo="Gastos por grupo, mês a mês">
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={mesesParaATela(dados, pequena)} margin={margem}>
          <CartesianGrid vertical={false} stroke="var(--color-borda)" />
          <XAxis dataKey="rotulo" {...eixoDosGraficos} />
          <YAxis tickFormatter={formatarMoedaCompacta} {...eixoY} {...eixoDosGraficos} />
          <Tooltip content={(props) => <DicaDosGrupos {...props} />} cursor={{ fill: 'var(--color-fundo)' }} />
          <Legend itemSorter={null} formatter={(nome: string) => <span className="text-texto-suave">{nome}</span>} />
          {grupos.map((g, i) => (
            <Bar key={g} dataKey={(p: (typeof dados)[number]) => p.valores[g]} name={g} stackId="grupos" fill={corDoLugar(i)} stroke="var(--color-superficie)" strokeWidth={1} maxBarSize={48} />
          ))}
        </BarChart>
      </ResponsiveContainer>
      <TabelaAcessivel titulo="Gastos por grupo em cada mês" colunas={['Mês', ...grupos]} linhas={dados.map((p) => [p.rotulo, ...grupos.map((g) => formatarMoeda(p.valores[g]))])} />
    </Cartao>
  )
}

function DicaDosGrupos({ active, payload, label }: PropsDaDica) {
  if (!active || !payload?.length) return null
  return (
    <CaixaDaDica titulo={label}>
      {payload
        .filter((p) => Number(p.value) > 0)
        .map((p) => (
          <span key={String(p.name)}>
            {String(p.name)} {formatarMoeda(Number(p.value))}
          </span>
        ))}
    </CaixaDaDica>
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
