import { formatarData } from '../../shared'
import { adicionarExtrato, adicionarFatura, adicionarPosicao, type DadosDaTransacao, type ResultadoDaFatura, type ResultadoDaImportacao } from './api'

type Incluido = { ok: true; transacoesNovas: number; duplicadas: number; fechamento?: string; sobras?: DadosDaTransacao[] } | { ok: true; posicao: string } | { ok: false; mensagem: string }

type Posicao = Extract<Awaited<ReturnType<typeof adicionarPosicao>>, { ok: true }>

/** Diz também o que ficou de fora, para o total não enganar. */
function fraseDaPosicao(posicao: Posicao) {
  if ('negociacoes' in posicao) {
    const { negociacoes, de, ate } = posicao
    return `${negociacoes} ${negociacoes === 1 ? 'negociação' : 'negociações'} da B3, de ${formatarData(de)} a ${formatarData(ate)}.`
  }
  const { data, ativos, semValor, abasNaoLidas } = posicao
  const partes = [`posição da B3 de ${formatarData(data)} com ${ativos} ${ativos === 1 ? 'ativo' : 'ativos'}.`]
  if (semValor > 0) partes.push(`${semValor} sem valor no arquivo ${semValor === 1 ? 'ficou' : 'ficaram'} de fora.`)
  if (abasNaoLidas.length > 0) partes.push(`Não li: ${abasNaoLidas.join(', ')}.`)
  return partes.join(' ')
}

export type ArquivoIncluido = { arquivo: File; resultado: Incluido }

export type Lote = { incluidos: ArquivoIncluido[]; semSenha: File[] }

/** Print da fatura que ainda não fechou. */
export const ehImagem = (arquivo: File) => arquivo.type.startsWith('image/') || /\.(png|jpe?g|webp|heic)$/i.test(arquivo.name)

// A fatura do Nubank em CSV não diz que é fatura, mas o cabeçalho é outro.
async function ehFatura(arquivo: File) {
  const nome = arquivo.name.toLowerCase()
  if (nome.endsWith('.pdf')) return true
  return nome.endsWith('.csv') && /^\uFEFF?date,/i.test(await arquivo.slice(0, 64).text())
}

const cabecalhosDeOutrosBancos = [
  /^\uFEFF?data,valor,identificador/i, // Nubank
  /^\uFEFF?"?data"?,"?lan[cç]amento"?,"?detalhes/i, // Banco do Brasil
  /^data;descri[cç][aã]o;valor;saldo\r?$/im, // Santander
]

// Só o Inter fecha mês: o extrato de outro banco não pode ser o último do lote. O PDF de extrato é do Itaú.
async function naoFechaMes(arquivo: File) {
  const nome = arquivo.name.toLowerCase()
  if (nome.endsWith('.pdf') || /^nu(bank)?[_-]/.test(nome)) return true
  if (!nome.endsWith('.csv')) return false
  const inicio = await arquivo.slice(0, 1024).text()
  return cabecalhosDeOutrosBancos.some((cabecalho) => cabecalho.test(inicio))
}

/**
 * As faturas vão antes, para o fechamento já contar o cartão, e só o último extrato fecha o mês:
 * senão cada arquivo do lote mandaria o próprio e-mail.
 */
export async function incluirArquivos(arquivos: File[], senha: string): Promise<Lote> {
  const lote: Lote = { incluidos: [], semSenha: [] }

  const posicoes = arquivos.filter((a) => /\.xlsx$/i.test(a.name))
  for (const arquivo of posicoes) {
    const resultado = await adicionarPosicao(arquivo)
    lote.incluidos.push({ arquivo, resultado: resultado.ok ? { ok: true, posicao: fraseDaPosicao(resultado) } : resultado })
  }

  const faturas: File[] = []
  const extratos: File[] = []
  for (const arquivo of arquivos.filter((a) => !posicoes.includes(a))) ((await ehFatura(arquivo)) ? faturas : extratos).push(arquivo)

  for (const arquivo of faturas) {
    const resultado: ResultadoDaFatura = await adicionarFatura(arquivo, senha)
    if (!resultado.ok && resultado.ehExtrato) extratos.push(arquivo)
    else if (!resultado.ok && resultado.pedeSenha) lote.semSenha.push(arquivo)
    else lote.incluidos.push({ arquivo, resultado })
  }

  const deOutroBanco = new Set<File>()
  for (const arquivo of extratos) if (await naoFechaMes(arquivo)) deOutroBanco.add(arquivo)
  extratos.sort((a, b) => Number(deOutroBanco.has(b)) - Number(deOutroBanco.has(a)))

  for (const [i, arquivo] of extratos.entries()) {
    const ultimo = i === extratos.length - 1
    const resultado: ResultadoDaImportacao = await adicionarExtrato(arquivo, ultimo)
    // Só o último tem o que dizer sobre o fechamento.
    lote.incluidos.push({ arquivo, resultado: resultado.ok && !ultimo ? { ...resultado, fechamento: undefined } : resultado })
  }

  return lote
}
