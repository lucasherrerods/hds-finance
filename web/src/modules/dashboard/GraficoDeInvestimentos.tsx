import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatarMoeda, formatarMoedaCompacta, Rosca } from '../../shared'
import type { Carteira } from '../import'
import { Cartao } from './Cartao'
import { eixoDosGraficos } from './estiloDosGraficos'
import { mesesParaATela, useGraficoCompacto } from './graficoCompacto'
import { classes, dadosDaEvolucao, valoresDaCarteira } from './investimentos'
import { CaixaDaDica, TabelaAcessivel, type PropsDaDica } from './partesDosGraficos'

/** Rosca com a divisão entre renda fixa e variável; o total fica no meio. */
export function RoscaDasClasses({ carteira }: { carteira: Carteira }) {
  const totais = valoresDaCarteira(carteira)
  const rotulo = carteira.valor ? 'Vale' : 'Aplicado'
  const fatias = classes.map((c) => ({ nome: c.rotulo, valor: totais[c.chave], cor: c.cor })).filter((f) => f.valor > 0)

  return (
    <div className="mx-auto w-full max-w-60">
      <Rosca
        className="aspect-square w-full"
        fatias={fatias.map((f) => ({ rotulo: f.nome, valor: f.valor, cor: f.cor }))}
        centro={
          <>
            <span className="text-sm text-texto-suave">{rotulo}</span>
            <span className="text-xl font-bold tracking-tight tabular-nums">{formatarMoeda(totais.total)}</span>
          </>
        }
      />
      <TabelaAcessivel
        titulo={`${rotulo} por classe`}
        colunas={['Classe', rotulo]}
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
