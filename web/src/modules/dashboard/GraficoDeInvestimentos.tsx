import { Area, AreaChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatarMoeda, formatarMoedaCompacta } from '../../shared'
import type { Carteira } from '../import'
import { Cartao } from './Cartao'
import { eixoDosGraficos } from './estiloDosGraficos'
import { mesesParaATela, useGraficoCompacto } from './graficoCompacto'
import { classes, dadosDaEvolucao, totaisDaCarteira } from './investimentos'
import { CaixaDaDica, TabelaAcessivel, type PropsDaDica } from './partesDosGraficos'

/** Rosca com a divisão entre renda fixa e variável; o total fica no meio. */
export function RoscaDasClasses({ carteira }: { carteira: Carteira }) {
  const totais = totaisDaCarteira(carteira)
  const fatias = classes.map((c) => ({ nome: c.rotulo, valor: totais[c.chave], cor: c.cor })).filter((f) => f.valor > 0)

  return (
    <div className="relative mx-auto aspect-square w-full max-w-60">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={fatias} dataKey="valor" nameKey="nome" innerRadius="68%" outerRadius="100%" paddingAngle={fatias.length > 1 ? 3 : 0} stroke="none">
            {fatias.map((f) => (
              <Cell key={f.nome} fill={f.cor} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-sm text-texto-suave">Aplicado</span>
        <span className="text-xl font-bold tracking-tight tabular-nums">{formatarMoeda(totais.total)}</span>
      </span>
      <TabelaAcessivel
        titulo="Aplicado por classe"
        colunas={['Classe', 'Aplicado']}
        linhas={fatias.map((f) => [f.nome, formatarMoeda(f.valor)])}
      />
    </div>
  )
}

/** Quanto estava aplicado em cada classe no fim de cada mês, empilhado. */
export function EvolucaoDasClasses({ carteira }: { carteira: Carteira }) {
  const { pequena, eixoY, margem } = useGraficoCompacto()
  const dados = dadosDaEvolucao(carteira)

  return (
    <Cartao titulo="Aplicado em cada classe, mês a mês">
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={mesesParaATela(dados, pequena)} margin={margem}>
          <CartesianGrid vertical={false} stroke="var(--color-borda)" />
          <XAxis dataKey="rotulo" {...eixoDosGraficos} />
          <YAxis tickFormatter={formatarMoedaCompacta} {...eixoY} {...eixoDosGraficos} />
          <Tooltip content={(props) => <Dica {...props} />} />
          <Legend formatter={(nome: string) => <span className="text-texto-suave">{nome}</span>} />
          {classes.map((c) => (
            <Area
              key={c.chave}
              dataKey={c.chave}
              name={c.rotulo}
              stackId="classes"
              type="monotone"
              stroke={c.cor}
              fill={c.cor}
              fillOpacity={0.25}
              strokeWidth={2}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
      <TabelaAcessivel
        titulo="Aplicado por classe em cada mês"
        colunas={['Mês', 'Renda fixa', 'Renda variável']}
        linhas={dados.map((p) => [p.rotulo, formatarMoeda(p.rendaFixa), formatarMoeda(p.rendaVariavel)])}
      />
    </Cartao>
  )
}

function Dica({ active, payload, label }: PropsDaDica) {
  if (!active || !payload?.length) return null
  return (
    <CaixaDaDica titulo={label}>
      {payload.map((p) => (
        <span key={String(p.name)}>
          {String(p.name)} {formatarMoeda(Number(p.value))}
        </span>
      ))}
    </CaixaDaDica>
  )
}
