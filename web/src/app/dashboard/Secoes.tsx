import { ArrowDownLeft, ChartPie, Crown, Download, ShieldCheck, ArrowUpRight, Check, ChevronRight, Sparkles, Equal, HandCoins, Lightbulb, Sigma, Smartphone, Trash2, type LucideIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { apagarPosicao, informarCusto, AtalhoDoIphone, AvisosNoAparelho, ContasAPagar, EnviarFechamento, OrcamentoDoMes, ProjecaoDoMes, RecorrentesDoMes, SugerirAoImportar, SugestoesDeCategoria } from '../../modules/admin'
import {
  Abas,
  AnaliseDoPeriodo,
  AnomaliasDoMes,
  CategoriasDoMes,
  DivisaoDasSaidas,
  InvestimentosDoPeriodo,
  FaturasDoCartao,
  GraficosDoPeriodo,
  indicadoresDoMes,
  melhorEPiorMes,
  PainelDoMes,
  periodoDosMeses,
  recortesDaEvolucao,
  RetrospectivaDoAno,
  SaldoDaConta,
  Seletor,
  seriesDoPeriodo,
  totaisDoPeriodo,
  TransacoesPorMes,
  type EdicaoDoHistorico,
} from '../../modules/dashboard'
import { PlanejarAporte } from '../../modules/contribution'
import type { ResumoMensal } from '../../modules/import'
import { BaixarRelatorio, CompartilharMes, CompartilharRetrospectiva } from '../../modules/report'
import { formatarMes, formatarMesCurto, formatarMoeda, formatarMoedaComSinal, Revelar, useTelaPequena } from '../../shared'
import { useDashboard } from './contextoDoDashboard'
import { Avatar, CabecalhoDaSecao, CartaoDeNumero, GrupoDeNumeros, SemDados } from './partes'
import { TopoDaVisaoGeral } from './TopoDaVisaoGeral'

// O layout só desenha as seções quando há pelo menos um mês, então `meses.at(-1)` sempre existe.
const useResumo = () => useDashboard().dados

export function VisaoGeral() {
  const resumo = useResumo()
  const { arquivos, dados, aoHistoricoMudar } = useDashboard()
  const ultimo = resumo.meses.at(-1)!
  const indicadores = indicadoresDoMes(resumo.meses)
  const recorrentes = !arquivos && <RecorrentesDoMes recorrentes={dados.recorrentes ?? []} aoMudar={(mensagem) => aoHistoricoMudar?.(mensagem)} />
  const saldo = resumo.saldos?.length ? <SaldoDaConta saldos={resumo.saldos} /> : resumo.saldo && <SaldoDaConta saldos={[resumo.saldo]} />
  const divisao = <DivisaoDasSaidas porMeio={ultimo.saidasPorMeio} faturaPaga={ultimo.faturaPaga} />
  const painel = resumo.painel && <PainelDoMes painel={resumo.painel} />
  const avisos = (
    <>
      <AnomaliasDoMes anomalias={dados.anomalias ?? []} />
      {ultimo.emprestimos ? (
        <p className="flex items-start gap-2 text-texto-suave">
          <HandCoins aria-hidden className="mt-1 size-4 shrink-0 opacity-70" />
          {formatarMoeda(ultimo.emprestimos)} de empréstimo entraram na conta e não contam como receita.
        </p>
      ) : null}
      {dados.projecao && <ProjecaoDoMes projecao={dados.projecao} semLivre />}
      {/* minmax(0,1fr): sem ele, um valor longo estica a coluna para fora da tela no celular. */}
      {!arquivos && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-6 lg:grid-cols-2">
          <OrcamentoDoMes
            orcamento={dados.orcamento ?? []}
            grupos={(dados.grupos ?? []).map((g) => g.nome)}
            aoSalvar={(mensagem) => aoHistoricoMudar?.(mensagem)}
          />
          {recorrentes}
        </div>
      )}
    </>
  )

  return (
    <>
      <TopoDaVisaoGeral
        mes={formatarMes(ultimo.ano, ultimo.mes).toLowerCase()}
        indicadores={indicadores}
        painel={resumo.painel}
        projecao={dados.projecao}
        comCartoes={!arquivos}
      />
      <Revelar atraso={0.1} className="flex flex-col gap-4 empty:hidden sm:gap-6 lg:flex-row lg:[&>*]:flex-1">
        {saldo}
        {dados.projecao && <ContasAPagar recorrentes={dados.recorrentes ?? []} />}
      </Revelar>
      {painel}
      {divisao}
      {avisos}
    </>
  )
}

export function Evolucao() {
  const { dados: resumo, edicao } = useDashboard()
  const [chave, setChave] = useState('recentes')
  const idDoPainel = useId()
  const recortes = recortesDaEvolucao(resumo.meses)
  // Se o ano escolhido sumir (o último mês dele foi apagado), volta para o recorte padrão.
  const recorte = recortes.find((r) => r.chave === chave) ?? recortes[0]
  const totais = totaisDoPeriodo(recorte.meses)
  const series = seriesDoPeriodo(recorte.meses)
  const comAbas = recortes.length > 1

  return (
    <>
      <CabecalhoDaSecao
        sobretitulo={periodoDosMeses(recorte.meses)}
        titulo="Evolução"
        descricao="Como entradas e saídas andaram mês a mês."
      />
      {comAbas && (
        <div className="azul faixa encosta pb-4 sm:pb-6">
          <Abas rotulo="Período da evolução" abas={recortes} selecionada={recorte.chave} aoSelecionar={setChave} idDoPainel={idDoPainel} />
        </div>
      )}
      <div id={idDoPainel} role={comAbas ? 'tabpanel' : undefined} className="flex flex-col gap-4 sm:gap-8">
        <GrupoDeNumeros>
          <CartaoDeNumero rotulo="Entrou no período" icone={ArrowDownLeft} valor={formatarMoedaComSinal(totais.entradas, 'entrada')} cor="text-entrada" serie={series.entradas} />
          <CartaoDeNumero rotulo="Saiu no período" icone={ArrowUpRight} valor={formatarMoedaComSinal(totais.saidas, 'saida')} cor="text-saida" serie={series.saidas} />
          <CartaoDeNumero rotulo="Gasto médio por mês" icone={Sigma} valor={formatarMoeda(totais.mediaDeSaidas)} />
        </GrupoDeNumeros>
        {recorte.meses.length < 2 ? (
          <SemDados>
            {comAbas
              ? 'Este período tem um mês só, então não há evolução para mostrar.'
              : 'Com um mês só não há evolução para mostrar. Exporte um período maior no app do Inter.'}
          </SemDados>
        ) : (
          <>
            <GraficosDoPeriodo meses={recorte.meses} />
            <AnaliseDoPeriodo meses={recorte.meses} entradas={totais.entradas} saidas={totais.saidas} />
          </>
        )}
        <TabelaDosMeses meses={recorte.meses} edicao={edicao} />
      </div>
    </>
  )
}

export function Retrospectiva() {
  const { dados } = useDashboard()
  const anos = dados.retrospectivas ?? []
  const [escolhido, setEscolhido] = useState(anos[0]?.ano)
  const idDoPainel = useId()
  const atual = anos.find((a) => a.ano === escolhido) ?? anos[0]

  return (
    <>
      <CabecalhoDaSecao
        sobretitulo={atual ? String(atual.ano) : 'Retrospectiva'}
        titulo="Retrospectiva"
        descricao="O ano em poucos números: quanto sobrou, os meses que mais pesaram e onde o dinheiro foi parar."
        sozinho={!atual}
      />
      {anos.length > 1 && (
        <div className="azul faixa encosta pb-4 sm:pb-6">
          <Abas
            rotulo="Ano da retrospectiva"
            abas={anos.map((a) => ({ chave: String(a.ano), rotulo: String(a.ano) }))}
            selecionada={String(atual!.ano)}
            aoSelecionar={(chave) => setEscolhido(Number(chave))}
            idDoPainel={idDoPainel}
          />
        </div>
      )}
      {atual ? (
        <div id={idDoPainel} role={anos.length > 1 ? 'tabpanel' : undefined} className="flex flex-col gap-4 sm:gap-8">
          <RetrospectivaDoAno key={atual.ano} retrospectiva={atual} />
          <CompartilharRetrospectiva retrospectiva={atual} />
        </div>
      ) : (
        <SemDados>Ainda não há meses para a retrospectiva.</SemDados>
      )}
    </>
  )
}

/** Aplicado menos resgatado. Quando o mês resgatou mais do que aplicou, diz isso por escrito, não só pelo sinal. */
function Investido({ valor }: { valor: number }) {
  if (valor === 0) return <span className="text-texto-suave">—</span>
  return valor > 0 ? (
    <>{formatarMoeda(valor)}</>
  ) : (
    <span className="text-texto-suave">
      resgatou {formatarMoeda(-valor)}
    </span>
  )
}

function TabelaDosMeses({ meses, edicao }: { meses: ResumoMensal[]; edicao?: EdicaoDoHistorico }) {
  const destaque = melhorEPiorMes(meses)
  const telaPequena = useTelaPequena()
  if (telaPequena) return <MesesNoCelular meses={meses} destaque={destaque} edicao={edicao} />

  return (
    <section aria-label="Resumo por mês" className="overflow-x-auto rounded-2xl border border-borda bg-superficie p-4 sm:p-6">
      <table className="w-full min-w-[40rem] text-left tabular-nums">
        <thead className="text-sm text-texto-suave">
          <tr>
            <th className="pb-3 font-medium">Mês</th>
            <th className="pb-3 text-right font-medium">Entrou</th>
            <th className="pb-3 text-right font-medium">Saiu</th>
            <th className="pb-3 text-right font-medium">Investiu</th>
            <th className="pb-3 text-right font-medium">Sobrou</th>
            {edicao?.aoApagarMes && (
              <th className="pb-3">
                <span className="sr-only">Ações</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {meses.toReversed().map((m) => (
            <tr key={`${m.ano}-${m.mes}`} className="border-t border-borda">
              <td className="py-3">
                <span className="flex items-center gap-2">
                  {formatarMesCurto(m.ano, m.mes)}
                  {destaque.melhor === `${m.ano}-${m.mes}` && <Selo tipo="melhor" />}
                  {destaque.pior === `${m.ano}-${m.mes}` && <Selo tipo="pior" />}
                </span>
              </td>
              <td className="py-3 text-right text-entrada">{formatarMoedaComSinal(m.entradas, 'entrada')}</td>
              <td className="py-3 text-right text-saida">{formatarMoedaComSinal(m.saidas, 'saida')}</td>
              <td className="py-3 text-right">
                <Investido valor={m.investimentos.aplicado - m.investimentos.resgatado} />
              </td>
              <td className={`py-3 text-right font-medium ${m.resultado < 0 ? 'text-saida' : 'text-entrada'}`}>
                {formatarMoedaComSinal(m.resultado, m.resultado < 0 ? 'saida' : 'entrada')}
              </td>
              {edicao?.aoApagarMes && (
                <td className="py-3 pl-3 text-right">
                  <button
                    type="button"
                    aria-label={`Apagar ${formatarMesCurto(m.ano, m.mes)}`}
                    onClick={() => edicao.aoApagarMes?.({ ano: m.ano, mes: m.mes })}
                    className="inline-grid size-8 place-items-center rounded-full text-texto-suave transition-colors hover:bg-fundo hover:text-saida"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

/** A tabela não cabe no celular: cada mês vira uma linha, com o que sobrou à direita. */
function MesesNoCelular({ meses, destaque, edicao }: { meses: ResumoMensal[]; destaque: ReturnType<typeof melhorEPiorMes>; edicao?: EdicaoDoHistorico }) {
  return (
    <section aria-label="Resumo por mês" className="flex flex-col gap-2">
      <h2 className="mt-2 text-lg font-semibold tracking-tight">Mês a mês</h2>
      <ul className="flex flex-col divide-y divide-borda">
        {meses.toReversed().map((m) => {
          const chave = `${m.ano}-${m.mes}`
          const investido = m.investimentos.aplicado - m.investimentos.resgatado
          return (
            <li key={chave} className="flex items-center gap-3 py-3">
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2 font-medium">
                  {formatarMesCurto(m.ano, m.mes)}
                  {destaque.melhor === chave && <Selo tipo="melhor" />}
                  {destaque.pior === chave && <Selo tipo="pior" />}
                </span>
                <span className="text-sm text-texto-suave tabular-nums">
                  {formatarMoedaComSinal(m.entradas, 'entrada')} · {formatarMoedaComSinal(m.saidas, 'saida')}
                </span>
                {investido !== 0 && (
                  <span className="text-sm text-texto-suave tabular-nums">
                    {investido > 0 && 'investiu '}
                    <Investido valor={investido} />
                  </span>
                )}
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className="text-sm text-texto-suave">{m.resultado < 0 ? 'Faltou' : 'Sobrou'}</span>
                <span className={`font-semibold tabular-nums ${m.resultado < 0 ? 'text-saida' : 'text-entrada'}`}>{formatarMoeda(Math.abs(m.resultado))}</span>
              </span>
              {edicao?.aoApagarMes && (
                <button
                  type="button"
                  aria-label={`Apagar ${formatarMesCurto(m.ano, m.mes)}`}
                  onClick={() => edicao.aoApagarMes?.({ ano: m.ano, mes: m.mes })}
                  className="grid size-10 shrink-0 place-items-center rounded-full text-texto-suave"
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Selo({ tipo }: { tipo: 'melhor' | 'pior' }) {
  const melhor = tipo === 'melhor'
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${melhor ? 'bg-entrada/15 text-entrada' : 'bg-saida/15 text-saida'}`}>
      {melhor ? '▲ melhor mês' : '▼ pior mês'}
    </span>
  )
}

/** Lê `?categoria=`, `?grupo=` e `?mes=AAAA-MM` da URL, que a aba Categorias manda ao clicar. */
export function Transacoes() {
  const { dados: resumo, edicao } = useDashboard()
  const [parametros] = useSearchParams()
  const [ano, mes] = (parametros.get('mes') ?? '').split('-').map(Number)
  const mesInicial = ano && mes ? { ano, mes } : undefined
  const filtroInicial = { categoria: parametros.get('categoria') ?? '', grupo: parametros.get('grupo') ?? '' }

  return (
    <>
      <CabecalhoDaSecao
        sobretitulo={`${resumo.quantidade} transações`}
        titulo="Transações"
        descricao={
          edicao?.aoApagar
            ? 'Escolha o período para ver cada lançamento. Troque a categoria, use o olho para tirar um lançamento das somas ou a lixeira para apagar.'
            : 'Escolha o período para ver cada lançamento. Troque a categoria ou use o olho para tirar um lançamento das somas. As mudanças somem ao fechar a aba.'
        }
      />
      <TransacoesPorMes
        key={parametros.toString()}
        meses={resumo.meses}
        transacoes={resumo.transacoes}
        edicao={edicao}
        mesInicial={mesInicial}
        filtroInicial={filtroInicial}
      />
    </>
  )
}

export function Investimentos() {
  const { dados: resumo, arquivos, avisar, aoHistoricoMudar } = useDashboard()
  const [planejando, setPlanejando] = useState(false)
  const comMovimento =
    Boolean(resumo.carteira?.valor) ||
    (resumo.carteira?.produtos.length ?? 0) > 0 || resumo.meses.some((m) => m.investimentos.aplicado > 0 || m.investimentos.resgatado > 0)

  async function apagarAPosicao() {
    if (!window.confirm('Apagar a posição da B3 guardada? As negociações e os valores que você informou também saem, e a tela volta a mostrar o que foi aplicado.')) return
    const resultado = await apagarPosicao()
    if (resultado.ok) aoHistoricoMudar?.('Posição da B3 apagada.')
    else avisar?.(resultado.mensagem)
  }

  async function informarOCusto(chave: string, valor: number | null) {
    const resultado = await informarCusto(chave, valor)
    if (resultado.ok) aoHistoricoMudar?.(valor === null ? 'Valor informado apagado.' : 'Valor guardado.')
    else avisar?.(resultado.mensagem)
  }

  return (
    <>
      <CabecalhoDaSecao
        sobretitulo={periodoDosMeses(resumo.meses)}
        titulo="Investimentos"
        descricao="Onde o dinheiro está, entre renda fixa e variável, e o que a B3 pagou de proventos."
        sozinho={!comMovimento}
        acoes={
          arquivos ? undefined : (
            <button
              type="button"
              onClick={() => setPlanejando(true)}
              aria-label="Planejar aporte"
              className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-primaria font-semibold text-primaria-texto transition-opacity hover:opacity-90 sm:px-4"
            >
              <ChartPie aria-hidden className="size-5" />
              <span className="hidden sm:inline">Planejar aporte</span>
            </button>
          )
        }
      />
      {comMovimento ? (
        <InvestimentosDoPeriodo meses={resumo.meses} transacoes={resumo.transacoes} carteira={resumo.carteira}
          aoApagarPosicao={arquivos ? undefined : () => void apagarAPosicao()}
          aoInformarCusto={arquivos ? undefined : (chave, valor) => void informarOCusto(chave, valor)}
        />
      ) : (
        <SemDados>Nenhuma aplicação ou resgate neste extrato.</SemDados>
      )}
      {planejando && <PlanejarAporte aoFechar={() => setPlanejando(false)} avisar={avisar} />}
    </>
  )
}

export function Categorias() {
  const { dados: resumo, arquivos, edicao, aoHistoricoMudar } = useDashboard()
  const navegar = useNavigate()
  const [sugerindo, setSugerindo] = useState(false)

  return (
    <>
      <CabecalhoDaSecao
        sobretitulo={periodoDosMeses(resumo.meses)}
        titulo="Categorias"
        descricao="Os gastos do mês por grupo. Clique numa categoria para ver as transações dela."
        acoes={
          !arquivos && (
            <button
              type="button"
              onClick={() => setSugerindo(true)}
              aria-label="Sugerir categorias com IA"
              title="Sugerir categorias com IA"
              className="grid size-11 place-items-center rounded-full border border-borda bg-superficie text-primaria transition-colors hover:border-primaria"
            >
              <Lightbulb aria-hidden className="size-5" />
            </button>
          )
        }
      />
      <CategoriasDoMes
        meses={resumo.meses}
        aoEscolher={(filtro, { ano, mes }) =>
          navegar(`../transacoes?${new URLSearchParams({ ...filtro, mes: `${ano}-${String(mes).padStart(2, '0')}` })}`, { relative: 'path' })
        }
      />
      {sugerindo && (
        <SugestoesDeCategoria
          categorias={edicao?.categorias ?? []}
          grupos={edicao?.grupos}
          aoAceitar={aoHistoricoMudar}
          aoFechar={() => setSugerindo(false)}
        />
      )}
    </>
  )
}

/** Só na área admin: a demonstração não lê fatura. */
export function CartaoDeCredito() {
  const { faturas = [] } = useResumo()

  return (
    <>
      <CabecalhoDaSecao
        sobretitulo={faturas.length === 1 ? '1 fatura' : `${faturas.length} faturas`}
        titulo="Cartões"
        descricao="Clique numa fatura para ver categorias e lançamentos. O pagamento é procurado no extrato da conta pelo valor e pela data."
        sozinho={faturas.length === 0}
      />
      {faturas.length === 0 ? (
        <SemDados>Nenhuma fatura incluída. Use "Incluir extrato" e escolha o PDF da fatura do Inter, prints da fatura aberta ou o CSV da fatura do Nubank.</SemDados>
      ) : (
        <FaturasDoCartao faturas={faturas} />
      )}
    </>
  )
}

const itensDoPdf = [
  'Resumo do mês, com saldo inicial e final',
  'Entradas e saídas dos últimos 12 meses',
  'Comparação com o mês anterior',
  'Gastos por categoria',
  'Posição dos investimentos',
]

const cartao = 'flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:p-6'

export function Relatorio() {
  const { dados, arquivos, ajustes, envioPorEmail } = useDashboard()
  const [escolhido, setEscolhido] = useState(dados.meses.length - 1)
  const mes = dados.meses[Math.min(escolhido, dados.meses.length - 1)]
  const idSeletor = useId()
  const admin = !arquivos
  const comEmail = admin && envioPorEmail

  return (
    <>
      <CabecalhoDaSecao
        sobretitulo="Fechamento"
        titulo="Relatório"
        descricao="O fechamento do mês em PDF, para guardar, compartilhar ou receber por e-mail."
        sozinho
      />
      <section aria-label="PDF do fechamento" className={`${cartao} md:grid md:grid-cols-[1fr_auto] md:gap-8`}>
        <div className="flex flex-col gap-6">
          {dados.meses.length > 1 ? (
            <span className="flex flex-col items-start gap-2">
              <label htmlFor={idSeletor} className="titulo-do-cartao">
                Mês do relatório
              </label>
              <Seletor id={idSeletor} value={escolhido} onChange={(e) => setEscolhido(Number(e.target.value))} className="w-full sm:w-64">
                {dados.meses.map((m, i) => (
                  <option key={`${m.ano}-${m.mes}`} value={i}>
                    {formatarMes(m.ano, m.mes)}
                  </option>
                ))}
              </Seletor>
            </span>
          ) : (
            <h2 className="text-2xl font-semibold tracking-tight">{formatarMes(mes.ano, mes.mes)}</h2>
          )}
          <dl className="flex azul sm:bg-fundo flex-col divide-y divide-borda rounded-2xl px-4">
            <NumeroDoRelatorio rotulo="Entrou" icone={ArrowDownLeft} valor={formatarMoedaComSinal(mes.entradas, 'entrada')} cor="text-entrada" />
            <NumeroDoRelatorio rotulo="Saiu" icone={ArrowUpRight} valor={formatarMoedaComSinal(mes.saidas, 'saida')} cor="text-saida" />
            <NumeroDoRelatorio rotulo="Sobrou" icone={Equal} valor={formatarMoedaComSinal(mes.resultado, mes.resultado >= 0 ? 'entrada' : 'saida')} />
          </dl>
          <DivisaoDasSaidas porMeio={mes.saidasPorMeio} faturaPaga={mes.faturaPaga} />
        </div>
        <div className="flex flex-col gap-4 border-borda pt-6 max-md:border-t md:border-l md:pt-0 md:pl-8">
          <h3 className="titulo-do-cartao">O que vai no PDF</h3>
          <ul className="flex flex-col gap-2">
            {itensDoPdf.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check aria-hidden className="size-4 text-entrada opacity-70" />
                {item}
              </li>
            ))}
          </ul>
          <BaixarRelatorio arquivos={arquivos ?? undefined} ajustes={ajustes} mes={mes} />
          <p className="text-sm text-texto-suave">
            {admin ? 'Montado a partir do seu histórico guardado.' : 'Montado na hora. O arquivo não fica salvo no servidor.'}
          </p>
        </div>
      </section>
      <div className={`grid gap-4 ${comEmail ? 'md:grid-cols-2' : ''}`}>
        <section aria-label="Compartilhar" className={cartao}>
          <h2 className="text-xl font-semibold tracking-tight">Compartilhar</h2>
          <p className="text-texto-suave">Abre o menu do seu aparelho. Onde ele não existe, o arquivo é baixado.</p>
          <CompartilharMes arquivos={arquivos ?? undefined} ajustes={ajustes} mes={mes} />
        </section>
        {comEmail && (
          <section aria-label="Enviar o fechamento" className={cartao}>
            <h2 className="text-xl font-semibold tracking-tight">Enviar por e-mail</h2>
            <p className="text-texto-suave">Vai para o seu e-mail. Um mês já enviado só sai de novo se você pedir.</p>
            <EnviarFechamento mes={mes} />
          </section>
        )}
      </div>
      {admin && (
        <section aria-label="Atalho do iPhone" className={cartao}>
          <div className="flex flex-col gap-2">
            <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <Smartphone aria-hidden className="size-5 opacity-70" />
              Atalho do iPhone
            </h2>
            <p className="max-w-[60ch] text-texto-suave">
              Registra na hora a compra paga com a Carteira.
            </p>
          </div>
          <AtalhoDoIphone />
        </section>
      )}
    </>
  )
}

function NumeroDoRelatorio({ rotulo, icone: Icone, valor, cor = 'text-texto' }: { rotulo: string; icone: LucideIcon; valor: string; cor?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="flex items-center gap-2 text-texto-suave">
        <Icone aria-hidden className="size-4 opacity-70" />
        {rotulo}
      </dt>
      <dd className={`text-lg font-semibold whitespace-nowrap tabular-nums ${cor}`}>{valor}</dd>
    </div>
  )
}

/** "março de 2026", no fuso de quem vê. */
const ingresso = (desde: string) => {
  const data = new Date(desde)
  return formatarMes(data.getFullYear(), data.getMonth() + 1)
}

/** Só na conta: quem entrou, o que está guardado e o que a pessoa faz com os próprios dados. */
export function Perfil() {
  const { conta, dados } = useDashboard()
  if (!conta) return null

  return (
    <>
      <CabecalhoDaSecao sobretitulo="Conta" titulo="Seu perfil" descricao="Quem está conectado e o que você faz com os seus dados." />
      <section aria-label="Quem está conectado" className="flex flex-col gap-4 azul faixa faixa-final encosta max-sm:items-center max-sm:text-center sm:flex-row sm:items-center sm:gap-6">
        <Avatar pessoa={conta} tamanho="size-20" />
        <span className="flex max-w-full min-w-0 flex-col gap-1">
          <span className="flex items-center gap-2 text-2xl max-sm:justify-center font-semibold tracking-tight">
            {conta.nome}
            {conta.dono && (
              <span className="flex items-center gap-1 rounded-full bg-primaria-suave px-2 py-0.5 text-xs font-medium text-primaria">
                <Crown aria-hidden className="size-3" />
                Dono
              </span>
            )}
          </span>
          <span className="truncate text-texto-suave">{conta.email}</span>
          <span className="text-sm text-texto-suave">
            Ingressou em {ingresso(conta.desde)} · {dados.quantidade} transações em {dados.meses.length} {dados.meses.length === 1 ? 'mês' : 'meses'}
          </span>
        </span>
      </section>

      {dados.retrospectivas?.[0] && (
        <Link
          to="../retrospectiva"
          relative="path"
          className="flex items-center gap-4 rounded-2xl border border-borda bg-superficie p-4 transition-colors hover:border-primaria/40 sm:p-6"
        >
          <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primaria-suave text-primaria">
            <Sparkles className="size-6" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-lg font-semibold">Sua retrospectiva de {dados.retrospectivas[0].ano}</span>
            <span className="text-texto-suave">O ano em poucos números, para ver e compartilhar.</span>
          </span>
          <ChevronRight aria-hidden className="size-5 shrink-0 opacity-60" />
        </Link>
      )}

      <AvisosNoAparelho className={cartao} />

      <SugerirAoImportar className={cartao} />

      <section aria-label="Seus dados" className={cartao}>
        <span className="flex items-start gap-3">
          <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-primaria" />
          <span className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold">Seus dados</h2>
            <span className="text-texto-suave">Do Google, guardamos só o seu nome, e-mail e foto. O histórico é só seu e sai daqui quando você quiser.</span>
          </span>
        </span>
        <div className="flex flex-col gap-3 border-t border-borda pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="flex flex-col">
            <span className="font-medium">Baixar meus dados</span>
            <span className="text-sm text-texto-suave">Tudo o que está guardado na sua conta, num arquivo JSON.</span>
          </span>
          <button
            type="button"
            onClick={conta.baixarDados}
            className="flex w-fit items-center gap-2 rounded-full border border-borda px-4 py-2 font-medium transition-colors hover:bg-fundo"
          >
            <Download aria-hidden className="size-4" />
            Baixar meus dados
          </button>
        </div>
      </section>

      <section aria-label="Zona de perigo" className={`${cartao} border-saida/40`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="flex flex-col">
            <span className="font-medium text-saida">Apagar minha conta</span>
            <span className="text-sm text-texto-suave">Apaga a conta e todo o histórico na hora. Não dá para desfazer.</span>
          </span>
          <button
            type="button"
            onClick={conta.apagarConta}
            className="flex w-fit items-center gap-2 rounded-full bg-saida px-4 py-2 font-medium text-fundo transition-opacity hover:opacity-90"
          >
            <Trash2 aria-hidden className="size-4" />
            Apagar minha conta
          </button>
        </div>
      </section>
    </>
  )
}
