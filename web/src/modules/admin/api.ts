import { chamarAdmin, enderecoAbsolutoDoAdmin, MENSAGEM_SEM_SERVIDOR, mensagemDoProblema } from '../../shared'
import type { Fatura, Saldo } from '../dashboard'
import type { Anomalia, Carteira, GrupoDeCategoria, Painel, ResumoMensal, Retrospectiva, TransacaoCategorizada } from '../import'

export type Historico = {
  meses: ResumoMensal[]
  painel: Painel | null
  transacoes: TransacaoCategorizada[]
  /** As categorias que dá para escolher ao corrigir uma transação. */
  categorias: string[]
  saldo: Saldo | null
  saldos?: Saldo[]
  faturas: Fatura[]
  grupos?: GrupoDeCategoria[]
  /** Só os grupos com limite, no mês mais recente. */
  orcamento?: Orcamento[]
  /** A soma dos grupos com limite. */
  orcamentoTotal?: Orcamento | null
  limiteDoCartao?: Orcamento | null
  recorrentes?: Recorrente[]
  /** Só quando o mês mais recente é o de hoje. */
  projecao?: Projecao | null
  carteira?: Carteira
  retrospectivas?: Retrospectiva[]
  anomalias?: Anomalia[]
}

export type Orcamento = { grupo: string; limite: number; gasto: number; percentual: number; situacao: 'Tranquilo' | 'Atencao' | 'Estourou' }

export type Recorrente = {
  descricao: string
  categoria: string
  grupo: string
  /** O valor de costume: o da última vez antes do mês. */
  valor: number
  dia: number
  situacao: 'Pendente' | 'Paga' | 'MaisCara'
  valorNoMes: number | null
  /** Achado pela repetição e ainda sem resposta: dá para confirmar ou dizer que não é recorrente. */
  sugerido?: boolean
}

/** Ignorada tira a sugestão; sem ela, confirma ou adiciona. Para adicionar, valor e dia são obrigatórios. */
export type DefinicaoDeRecorrente = { descricao: string; ignorada?: boolean; valor?: number; dia?: number }

export type Projecao = {
  ano: number
  mes: number
  diasPassados: number
  diasNoMes: number
  gastoAteAgora: number
  gastoProjetado: number
  recorrentesPendentes: number
  /** O gasto de costume nos dias que faltam, sem as recorrentes. */
  gastoDosProximosDias: number
  /** O que já entrou ou o costume dos últimos meses, o que for maior. */
  entradasPrevistas: number
  /** Aplicado menos resgatado no mês. Não é gasto: não sai da sobra. */
  investidoNoMes: number
  /** O resultado do mês: renda menos gasto previsto. O investido não entra. */
  sobraProjetada: number
  /** Renda menos o investido, o já gasto e as recorrentes que faltam: o que ainda dá para gastar sem mexer no investimento. */
  livre: number
  livrePorDia: number
  /** Renda menos o investido e o gasto previsto: negativo quando o ritmo de costume passa do livre. */
  saldoProjetado: number
}

type Falha = { ok: false; mensagem: string }

const falhaSemServidor: Falha = { ok: false, mensagem: MENSAGEM_SEM_SERVIDOR }

const json = (corpo: unknown): RequestInit => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(corpo),
})

/** Dono: só a conta do dono recebe e-mail (o Resend, sem domínio verificado, só entrega para ele). */
/** `desde`: quando a pessoa entrou pela primeira vez, em ISO. */
export type Conta = { email: string; nome: string; foto: string | null; dono: boolean; desde: string }

/**
 * O login é uma navegação, não um fetch: o navegador vai até a api, que manda para o Google e volta ao painel
 * com o cookie de sessão. Com "salvar", o painel abre pronto para guardar o que foi processado na demonstração.
 */
export const enderecoDeEntrar = (destino?: 'salvar') =>
  `${enderecoAbsolutoDoAdmin()}/google/entrar${destino ? `?destino=${destino}` : ''}`

/** A conta da sessão, ou null sem sessão (ou sem servidor). */
export async function buscarConta(): Promise<Conta | null> {
  const resposta = await chamarAdmin('/acesso/sessao')
  return resposta?.ok ? ((await resposta.json()) as Conta) : null
}

/** Apaga a conta e tudo o que ela guardou. Não dá para desfazer. */
export async function apagarConta(): Promise<{ ok: true } | Falha> {
  const resposta = await chamarAdmin('/conta', { method: 'DELETE' })
  if (!resposta) return falhaSemServidor
  return resposta.ok ? { ok: true } : { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível apagar a conta.') }
}

/** Tudo o que a conta guardou, num JSON para baixar. */
export async function baixarMeusDados(): Promise<{ ok: true; arquivo: Blob } | Falha> {
  const resposta = await chamarAdmin('/conta/dados')
  if (!resposta) return falhaSemServidor
  return resposta.ok
    ? { ok: true, arquivo: await resposta.blob() }
    : { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível juntar os seus dados.') }
}

export async function sair(): Promise<void> {
  await chamarAdmin('/acesso/sair', { method: 'POST' })
}

export type ResultadoDoHistorico = { ok: true; historico: Historico } | Falha

export async function buscarHistorico(): Promise<ResultadoDoHistorico> {
  const resposta = await chamarAdmin('/historico')
  if (!resposta) return falhaSemServidor
  if (resposta.ok) return { ok: true, historico: (await resposta.json()) as Historico }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível ler o histórico.') }
}

export type ResultadoDaImportacao = { ok: true; transacoesNovas: number; duplicadas: number; fechamento: string } | Falha

/** Guarda as transações novas, anota até onde o extrato vai e fecha o mês se ele ficou completo. */
export async function adicionarExtrato(arquivo: File, fechar = true): Promise<ResultadoDaImportacao> {
  const corpo = new FormData()
  corpo.append('arquivo', arquivo)

  const resposta = await chamarAdmin(`/extratos${fechar ? '' : '?fechar=false'}`, { method: 'POST', body: corpo })
  if (!resposta) return falhaSemServidor
  if (resposta.ok) return { ok: true, ...((await resposta.json()) as Omit<Extract<ResultadoDaImportacao, { ok: true }>, 'ok'>) }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível importar o extrato.') }
}

/** `sobras`: compras lidas dos prints que a fatura fechada não confirmou. */
export type ResultadoDaFatura =
  | { ok: true; transacoesNovas: number; duplicadas: number; sobras?: DadosDaTransacao[] }
  | { ok: false; mensagem: string; pedeSenha: boolean; /** O PDF é o extrato da conta (Itaú), não fatura. */ ehExtrato?: true }

/** A senha vai no corpo e só abre o PDF: a api não guarda. */
export async function adicionarFatura(arquivo: File, senha: string): Promise<ResultadoDaFatura> {
  const corpo = new FormData()
  corpo.append('arquivo', arquivo)
  if (senha) corpo.append('senha', senha)

  const resposta = await chamarAdmin('/faturas', { method: 'POST', body: corpo })
  if (!resposta) return { ...falhaSemServidor, pedeSenha: false }
  if (resposta.ok) return { ok: true, ...((await resposta.json()) as Omit<Extract<ResultadoDaFatura, { ok: true }>, 'ok'>) }
  const ehExtrato = resposta.status === 422 && Boolean(((await resposta.clone().json().catch(() => ({}))) as { extrato?: boolean }).extrato)
  return {
    ok: false,
    mensagem: await mensagemDoProblema(resposta, 'Não foi possível importar a fatura.'),
    pedeSenha: resposta.status === 423,
    ...(ehExtrato ? { ehExtrato: true as const } : {}),
  }
}

export type ResultadoDaPosicao =
  | { ok: true; data: string; ativos: number; semValor: number; abasNaoLidas: string[] }
  | { ok: true; negociacoes: number; de: string; ate: string }
  | Falha

/** O Excel de posição da Área do Investidor da B3, que troca a guardada, ou o de negociação, com as compras e vendas. */
export async function adicionarPosicao(arquivo: File): Promise<ResultadoDaPosicao> {
  const corpo = new FormData()
  corpo.append('arquivo', arquivo)

  const resposta = await chamarAdmin('/posicao', { method: 'POST', body: corpo })
  if (!resposta) return falhaSemServidor
  if (resposta.ok) return { ...((await resposta.json()) as Extract<ResultadoDaPosicao, { ok: true }>), ok: true }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível importar a posição.') }
}

export async function apagarPosicao(): Promise<{ ok: true } | Falha> {
  const resposta = await chamarAdmin('/posicao', { method: 'DELETE' })
  if (!resposta) return falhaSemServidor
  return resposta.ok ? { ok: true } : { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível apagar a posição.') }
}

/** Preço médio na bolsa, total aplicado na renda fixa. Nulo apaga o que foi informado. */
export const informarCusto = (chave: string, valor: number | null) => ajustar('/posicao/custos', { chave, valor }, 'Não foi possível guardar o valor.')

/** Guarda como provisórias as compras conferidas nos prints da fatura aberta. Compra é negativa; estorno, positivo. */
export async function registrarFaturaAberta(
  compras: DadosDaTransacao[],
): Promise<{ ok: true; transacoesNovas: number; duplicadas: number } | Falha> {
  const resposta = await chamarAdmin('/faturas/aberta', { method: 'POST', ...json({ compras }) })
  if (!resposta) return falhaSemServidor
  if (resposta.ok) return { ok: true, ...((await resposta.json()) as { transacoesNovas: number; duplicadas: number }) }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível guardar as compras.') }
}

export type ResultadoDaRemocao = { ok: true; apagadas: number } | Falha

export type DadosDaTransacao = Pick<TransacaoCategorizada, 'data' | 'valor' | 'descricao'>

export async function apagarTransacao({ data, valor, descricao }: DadosDaTransacao): Promise<ResultadoDaRemocao> {
  // No corpo, nunca na URL: ela vai parar nos logs de acesso.
  return remover('/transacoes/apagar', { method: 'POST', ...json({ data, valor, descricao }) }, 'Não foi possível apagar a transação.')
}

export async function apagarMes({ ano, mes }: MesDoFechamento): Promise<ResultadoDaRemocao> {
  return remover(`/meses/${ano}-${String(mes).padStart(2, '0')}`, { method: 'DELETE' }, 'Não foi possível apagar o mês.')
}

async function remover(caminho: string, opcoes: RequestInit, padrao: string): Promise<ResultadoDaRemocao> {
  const resposta = await chamarAdmin(caminho, opcoes)
  if (!resposta) return falhaSemServidor
  if (resposta.ok) return { ok: true, apagadas: ((await resposta.json()) as { apagadas: number }).apagadas }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, padrao) }
}

export type MesDoFechamento = { ano: number; mes: number }

export type ResultadoDoFechamento = { ok: true; mensagem: string } | { ok: false; mensagem: string; jaEnviado: boolean }

export async function enviarFechamento(mes: MesDoFechamento, forcar = false): Promise<ResultadoDoFechamento> {
  const consulta = `mes=${mes.ano}-${String(mes.mes).padStart(2, '0')}${forcar ? '&forcar=true' : ''}`

  const resposta = await chamarAdmin(`/fechamento?${consulta}`, { method: 'POST' })
  if (!resposta) return { ...falhaSemServidor, jaEnviado: false }
  if (resposta.ok) return { ok: true, mensagem: ((await resposta.json()) as { mensagem: string }).mensagem }
  return {
    ok: false,
    mensagem: await mensagemDoProblema(resposta, 'Não foi possível enviar o fechamento.'),
    jaEnviado: resposta.status === 409,
  }
}

/** Só para esta transação; nulo volta à categoria automática. */
export async function mudarCategoria(chave: string, categoria: string | null): Promise<{ ok: true } | Falha> {
  return ajustar('/transacoes/categoria', { chave, categoria }, 'Não foi possível trocar a categoria.')
}

export async function ocultarTransacao(chave: string, oculta: boolean): Promise<{ ok: true } | Falha> {
  return ajustar('/transacoes/oculta', { chave, oculta }, 'Não foi possível mudar a transação.')
}

async function ajustar(caminho: string, corpo: unknown, padrao: string): Promise<{ ok: true } | Falha> {
  const resposta = await chamarAdmin(caminho, { method: 'PUT', ...json(corpo) })
  if (!resposta) return falhaSemServidor
  return resposta.ok ? { ok: true } : { ok: false, mensagem: await mensagemDoProblema(resposta, padrao) }
}

/** Guarda a categoria escolhida para essa descrição; daqui pra frente ela vence as regras. */
export async function corrigirCategoria(descricao: string, categoria: string): Promise<{ ok: true } | Falha> {
  return ajustar('/categorias', { descricao, categoria }, 'Não foi possível trocar a categoria.')
}

/** Limite nulo tira o limite do grupo. */
export async function definirOrcamento(grupo: string, limite: number | null): Promise<{ ok: true } | Falha> {
  return ajustar('/orcamentos', { grupo, limite }, 'Não foi possível salvar o limite.')
}

export async function definirRecorrente(definicao: DefinicaoDeRecorrente): Promise<{ ok: true } | Falha> {
  return ajustar('/recorrentes', definicao, 'Não foi possível salvar o recorrente.')
}

/** Esquece a decisão: o que era sugestão volta a ser sugestão, e o adicionado some. POST para a descrição não ir na URL. */
export async function removerRecorrente(descricao: string): Promise<{ ok: true } | Falha> {
  const resposta = await chamarAdmin('/recorrentes/remover', { method: 'POST', ...json({ descricao }) })
  if (!resposta) return falhaSemServidor
  return resposta.ok ? { ok: true } : { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível remover o recorrente.') }
}

export type Alerta = { tipo: string; assunto: string; valor: number; referencia: number | null; texto: string }

/** Comentário nulo quando a IA não está configurada ou não respondeu; os alertas vêm sempre. */
export type Analise = { ano: number; mes: number; comentario: string | null; alertas: Alerta[] }

/** As análises já buscadas nesta aba, por mês: voltar à Visão geral não pede de novo. */
const analises = new Map<string, Analise>()

/** Esquece as análises guardadas: o histórico mudou, então o próximo pedido vai à api. */
export function esquecerAnalises() {
  analises.clear()
}

export async function buscarAnalise(mes: MesDoFechamento): Promise<{ ok: true; analise: Analise | null } | Falha> {
  const chave = `${mes.ano}-${String(mes.mes).padStart(2, '0')}`
  const guardada = analises.get(chave)
  if (guardada) return { ok: true, analise: guardada }
  const resposta = await chamarAdmin(`/assistente/analise?mes=${chave}`)
  if (!resposta) return falhaSemServidor
  if (resposta.status === 204) return { ok: true, analise: null }
  if (resposta.ok) {
    // Resposta fora do formato vale como sem análise: o painel nunca quebra por causa do assistente.
    const corpo = (await resposta.json().catch(() => null)) as Analise | null
    const analise = Array.isArray(corpo?.alertas) ? corpo : null
    // Sem comentário da IA (chave ausente ou Gemini fora do ar) não guarda: a próxima visita tenta de novo.
    if (analise?.comentario) analises.set(chave, analise)
    return { ok: true, analise }
  }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível analisar o mês.') }
}

/** Categoria nula: a IA não soube classificar, e a pessoa escolhe à mão. */
export type SugestaoDeCategoria = { descricao: string; categoria: string | null; quantidade: number; valor: number }

export type MesSemCategoria = { ano: number; mes: number; quantidade: number }

/** Não chama a IA: só conta, por mês, os gastos que ela receberia. */
export async function buscarMesesSemCategoria(): Promise<{ ok: true; meses: MesSemCategoria[] } | Falha> {
  const resposta = await chamarAdmin('/assistente/sugestoes/meses')
  if (!resposta) return falhaSemServidor
  if (resposta.ok) {
    const corpo: unknown = await resposta.json().catch(() => null)
    return { ok: true, meses: Array.isArray(corpo) ? (corpo as MesSemCategoria[]) : [] }
  }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível buscar os meses sem categoria.') }
}

/** Sem mês ("AAAA-MM"), a IA olha todos os meses. */
export async function buscarSugestoes(mes?: string): Promise<{ ok: true; iaRespondeu: boolean; sugestoes: SugestaoDeCategoria[] } | Falha> {
  const resposta = await chamarAdmin(mes ? `/assistente/sugestoes?mes=${mes}` : '/assistente/sugestoes')
  if (!resposta) return falhaSemServidor
  if (resposta.ok) {
    const corpo = (await resposta.json().catch(() => null)) as { iaRespondeu?: boolean; itens?: SugestaoDeCategoria[] } | null
    return { ok: true, iaRespondeu: corpo?.iaRespondeu === true, sugestoes: corpo?.itens ?? [] }
  }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível buscar as sugestões.') }
}

/** Lugares sem categoria depois de incluir um extrato. Desligado, a IA não foi chamada e `comSugestao` é zero. */
export type SugestoesAoImportar = { ligado: boolean; lugares: number; comSugestao: number }

/** Nulo quando não deu para saber: o extrato já entrou, então a falha não vira aviso. */
export async function buscarSugestoesAoImportar(): Promise<SugestoesAoImportar | null> {
  const resposta = await chamarAdmin('/assistente/sugestoes/ao-importar', { method: 'POST' })
  return resposta?.ok ? ((await resposta.json().catch(() => null)) as SugestoesAoImportar | null) : null
}

/** O que a pessoa deixou a IA receber. Tudo começa desligado. */
export type PreferenciasDaIa = { sugerirAoImportar: boolean; explicarAporte: boolean }

export async function buscarPreferenciasDaIa(): Promise<({ ok: true } & PreferenciasDaIa) | Falha> {
  const resposta = await chamarAdmin('/assistente/preferencias')
  if (!resposta) return falhaSemServidor
  if (resposta.ok) return { ok: true, ...((await resposta.json()) as PreferenciasDaIa) }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível ler esta preferência.') }
}

/** Só muda o que vier. */
export const definirPreferenciasDaIa = (preferencias: Partial<PreferenciasDaIa>) =>
  ajustar('/assistente/preferencias', preferencias, 'Não foi possível mudar esta preferência.')

export type MensagemDoChat = { daPessoa: boolean; texto: string }

/** Uma linha da lista que acompanha a resposta, como cada assinatura. O valor vem das contas da api, não da IA. */
export type ItemDaResposta = { nome: string; categoria: string; valor: number }

/** A pergunta e as mensagens anteriores vão no corpo, nunca na URL. A api não guarda a conversa. */
export async function perguntar(
  pergunta: string,
  anteriores: MensagemDoChat[],
): Promise<{ ok: true; resposta: string; itens?: ItemDaResposta[]; proximas?: string[] } | Falha> {
  const resposta = await chamarAdmin('/assistente/pergunta', { method: 'POST', ...json({ pergunta, anteriores }) })
  if (!resposta) return falhaSemServidor
  if (resposta.ok) return { ok: true, ...((await resposta.json()) as { resposta: string; itens?: ItemDaResposta[]; proximas?: string[] }) }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível responder.') }
}

/** Sem chave, o servidor não tem notificações. Os aparelhos são os endereços de push que a conta já ativou. */
export type NotificacoesDaConta = { chavePublica: string | null; aparelhos: string[]; desligados: TipoDeAviso[]; comBanco?: boolean }

export type TipoDeAviso = 'Limite' | 'Manha' | 'Dia' | 'Semana' | 'Fechamento' | 'Banco'

export type Aparelho = { endereco: string; chavePublica: string; segredo: string }

export async function buscarNotificacoes(): Promise<{ ok: true; notificacoes: NotificacoesDaConta } | Falha> {
  const resposta = await chamarAdmin('/notificacoes')
  if (!resposta) return falhaSemServidor
  if (resposta.ok) return { ok: true, notificacoes: (await resposta.json()) as NotificacoesDaConta }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível ler as notificações.') }
}

/** Vale para todos os aparelhos da conta. */
export async function ligarAviso(tipo: TipoDeAviso, ligado: boolean): Promise<{ ok: true } | Falha> {
  const resposta = await chamarAdmin('/notificacoes/avisos', { method: 'PUT', ...json({ tipo, ligado }) })
  if (!resposta) return falhaSemServidor
  return resposta.ok ? { ok: true } : { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível mudar este aviso.') }
}

/** Manda um aviso de teste e diz se algum aparelho da conta recebeu. */
export async function testarNotificacao(): Promise<{ ok: true; recebido: boolean } | Falha> {
  const resposta = await chamarAdmin('/notificacoes/testar', { method: 'POST' })
  if (!resposta) return falhaSemServidor
  if (resposta.ok) return { ok: true, recebido: ((await resposta.json()) as { recebido: boolean }).recebido }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível enviar o teste.') }
}

/** Ligada só na conta do dono, com as chaves do Pluggy no servidor. */
export type ConexaoDoBanco = {
  ligada: boolean
  sucessoEm: string | null
  bancoLidoEm: string | null
  venceEm: string | null
  problema: 'AutorizacaoVencida' | 'ChaveRecusada' | 'ForaDoAr' | null
  faturaQueNaoFechou: string | null
}

export async function buscarConexaoDoBanco(): Promise<{ ok: true; conexao: ConexaoDoBanco } | Falha> {
  const resposta = await chamarAdmin('/banco')
  if (!resposta) return falhaSemServidor
  if (resposta.ok) return { ok: true, conexao: (await resposta.json()) as ConexaoDoBanco }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível ler a conexão com o banco.') }
}

export async function atualizarBanco(): Promise<{ ok: true; novas: number; muitoRecente: boolean } | Falha> {
  const resposta = await chamarAdmin('/banco', { method: 'POST' })
  if (!resposta) return falhaSemServidor
  if (resposta.ok) return { ok: true, ...((await resposta.json()) as { novas: number; muitoRecente: boolean }) }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível atualizar o banco.') }
}

export async function ativarAparelho(aparelho: Aparelho): Promise<{ ok: true } | Falha> {
  const resposta = await chamarAdmin('/notificacoes/ativar', { method: 'POST', ...json(aparelho) })
  if (!resposta) return falhaSemServidor
  return resposta.ok ? { ok: true } : { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível ativar as notificações.') }
}

export async function desativarAparelho(endereco: string): Promise<{ ok: true } | Falha> {
  const resposta = await chamarAdmin('/notificacoes/desativar', { method: 'POST', ...json({ endereco }) })
  if (!resposta) return falhaSemServidor
  return resposta.ok ? { ok: true } : { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível desativar as notificações.') }
}

export type TokenDoAtalho = { id: number; nome: string; criadoEm: string; usadoEm: string | null }

export async function listarTokens(): Promise<{ ok: true; tokens: TokenDoAtalho[] } | Falha> {
  const resposta = await chamarAdmin('/atalho/tokens')
  if (!resposta) return falhaSemServidor
  if (resposta.ok) return { ok: true, tokens: (await resposta.json()) as TokenDoAtalho[] }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível listar os tokens.') }
}

/** O token só vem nesta resposta: a api guarda apenas o resumo dele. */
export async function criarToken(nome: string): Promise<{ ok: true; token: Omit<TokenDoAtalho, 'usadoEm'> & { token: string } } | Falha> {
  const resposta = await chamarAdmin('/atalho/tokens', { method: 'POST', ...json({ nome }) })
  if (!resposta) return falhaSemServidor
  if (resposta.ok) return { ok: true, token: await resposta.json() }
  return { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível criar o token.') }
}

export async function revogarToken(id: number): Promise<{ ok: true } | Falha> {
  const resposta = await chamarAdmin(`/atalho/tokens/${id}`, { method: 'DELETE' })
  if (!resposta) return falhaSemServidor
  return resposta.ok ? { ok: true } : { ok: false, mensagem: await mensagemDoProblema(resposta, 'Não foi possível revogar o token.') }
}

