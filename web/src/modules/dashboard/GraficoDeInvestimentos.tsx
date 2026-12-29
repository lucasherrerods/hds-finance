import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatarMoeda, formatarMoedaCompacta, Rosca } from '../../shared'
import type { Carteira } from '../import'
import { Cartao } from './Cartao'
import { eixoDosGraficos } from './estiloDosGraficos'
import { mesesParaATela, useGraficoCompacto } from './graficoCompacto'
import { Ganho } from './Ganho'
import { ativosComCor, classes, dadosDaEvolucao, valoresDaCarteira } from './investimentos'
import { CaixaDaDica, TabelaAcessivel, type PropsDaDica } from './partesDosGraficos'

type PropsDaRosca = { carteira: Carteira; emFoco: string | null; aoFocar: (id: string | null) => void }

/** Uma fatia por ativo, nos tons da classe dele. O meio traz o total e quanto rendeu, ou o ativo em foco. */
export function RoscaDosAtivos({ carteira, emFoco, aoFocar }: PropsDaRosca) {
  const totais = valoresDaCarteira(carteira)
  const rotulo = carteira.valor ? 'Vale' : 'Aplicado'
  const ativos = ativosComCor(carteira)
  const focado = ativos.find((a) => a.id === emFoco)
  // Os que só o extrato conhece também ficam fora da soma.
  const semDados = carteira.valor?.rendimento ? ativos.filter((a) => !a.rendimento).length : 0
  const rendimento = focado ? focado.rendimento : carteira.valor?.rendimento

  return (
    <div className="mx-auto w-full max-w-60">
      <Rosca
        className="aspect-square w-full"
        fatias={ativos.map((a) => ({ rotulo: a.id, valor: a.valor, cor: a.cor }))}
        emFoco={focado?.id}
        aoFocar={aoFocar}
        centro={
          <>
            {focado && <span className="line-clamp-2 max-w-32 text-xs text-texto-suave">{focado.codigo ?? focado.nome}</span>}
            <span className="text-lg font-bold tracking-tight tabular-nums">{formatarMoeda(focado?.valor ?? totais.total)}</span>
            {rendimento && <Ganho className="text-xs" ganho={rendimento.ganho} percentual={rendimento.percentual} />}
            {!focado && semDados > 0 && (
              <span className="text-xs text-texto-suave">
                em {ativos.length - semDados} de {ativos.length} ativos
              </span>
            )}
          </>
        }
      />
      <TabelaAcessivel
        titulo={`${rotulo} por classe`}
        colunas={['Classe', rotulo]}
        linhas={classes.filter((c) => totais[c.chave] > 0).map((c) => [c.rotulo, formatarMoeda(totais[c.chave])])}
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
