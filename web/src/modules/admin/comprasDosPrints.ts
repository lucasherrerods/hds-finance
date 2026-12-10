/** Uma compra lida dos prints da fatura aberta do Inter, ainda por conferir. Valor sempre positivo; nulo quando não deu para ler. */
export type CompraLida = { data: string | null; descricao: string; valor: number | null; estorno: boolean; parcela: string | null; conferir: boolean }

export type LeituraDosPrints = { compras: CompraLida[]; /** Entre dois prints não há compra em comum: pode faltar alguma. */ buracos: number; /** A primeira compra da lista está cortada e não entrou. */ comecoCortado: boolean }

type Print = { compras: CompraLida[]; /** O que aparece antes da primeira data ou valor: o fim de uma compra cortada no topo. */ topo: string[]; comecoCortado: boolean }

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado']
const UM_DIA = 24 * 60 * 60 * 1000
const ANOS_ATRAS = 4

const DATA = /^([a-z]+)(?:-feira)?\s*[,.]?\s+(\d{1,2})\s+de\s+([a-z]{3})/
const VALOR = /([-−–—+])?\s*R\$\s*(\d[\d.,/]*)/
const PARCELA = /\bparcela\s+(\d{1,3})\s*(?:de|\/)\s*(\d{1,3})\b/i

export const semAcento = (texto: string) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const emUtc = (iso: string) => new Date(`${iso}T00:00:00Z`)
const emIso = (data: Date) => data.toISOString().slice(0, 10)

/** A tela não mostra o ano: vale o mais recente que não passa de hoje e cai no dia da semana escrito. */
function lerData(linha: string, hoje: string): { data: string; certa: boolean } | null {
  const limpa = semAcento(linha)
  if (/^hoje\b/.test(limpa) && limpa.length < 20) return { data: hoje, certa: true }
  if (/^ontem\b/.test(limpa) && limpa.length < 20) return { data: emIso(new Date(emUtc(hoje).getTime() - UM_DIA)), certa: true }
  const achada = DATA.exec(limpa)
  const mes = achada ? MESES.indexOf(achada[3]) : -1
  if (!achada || mes < 0) return null

  const candidatas = Array.from({ length: ANOS_ATRAS }, (_, i) => new Date(Date.UTC(Number(hoje.slice(0, 4)) - i, mes, Number(achada[2])))).filter(
    (d) => d.getUTCMonth() === mes && emIso(d) <= hoje,
  )
  const noDiaCerto = candidatas.find((d) => d.getUTCDay() === DIAS.indexOf(achada[1]))
  const escolhida = noDiaCerto ?? candidatas[0]
  return escolhida ? { data: emIso(escolhida), certa: noDiaCerto !== undefined } : null
}

/** "1.234,56"; aceita o separador trocado pela leitura ("151/18"), mas não um número sem centavos ou com milhar quebrado. */
export function lerValor(texto: string): number | null {
  const partes = /^(\d{1,3}(?:[.,]\d{3})*|\d+)[.,/](\d{2})$/.exec(texto.trim())
  const valor = partes ? Number(`${partes[1].replace(/\D/g, '')}.${partes[2]}`) : 0
  return valor > 0 ? valor : null
}

/** Tira do fim o que é da cidade: ela vem colada ao nome ou na linha de baixo. */
const semCidade = (nome: string) =>
  nome
    .replace(/\s+/g, ' ')
    .replace(/[\s—–-]+BRA$/i, '')
    .replace(/[\s—–-]+S[AÃ]O(?: PAULO)?$/i, '')
    .replace(/[\s—–-]+$/, '')
    .trim()

/** O texto de um print, na ordem da tela: data, categoria do banco, valor, loja, cidade e, às vezes, a parcela. */
export function lerPrint(texto: string, hoje: string): Print {
  const compras: CompraLida[] = []
  const topo: string[] = []
  let data: ReturnType<typeof lerData> = null
  let atual: CompraLida | null = null
  let comecoCortado = false

  for (const linha of texto.split('\n').map((l) => l.trim()).filter(Boolean)) {
    if (/^antecipar fatura/i.test(linha)) break
    const novaData = lerData(linha, hoje)
    if (novaData) {
      data = novaData
      atual = null
      continue
    }
    if (/R\$/.test(linha)) {
      const achado = VALOR.exec(linha)
      const valor = achado ? lerValor(achado[2].replace(/[.,/]+$/, '')) : null
      // Sem sinal, tanto pode ser estorno como um "-" que a leitura perdeu: a pessoa confere.
      const semSinal = !achado?.[1]
      // No alto da tela, antes da lista, fica o total da fatura.
      if (!data && semSinal) continue
      atual = {
        data: data?.data ?? null,
        descricao: '',
        valor,
        estorno: semSinal || achado?.[1] === '+',
        parcela: null,
        conferir: valor === null || semSinal || data?.certa === false,
      }
      compras.push(atual)
      continue
    }
    // Desenho de ícone vira uma letra ou símbolo solto.
    if ((linha.match(/\p{L}/gu) ?? []).length < 2) continue
    if (!atual) {
      if (compras.length === 0 && !data) {
        topo.push(semCidade(linha))
        // Toda compra termina no país: ele solto no alto é o fim de uma que ficou para fora.
        comecoCortado ||= /\bBRA$/i.test(linha)
      }
      continue
    }
    const parcela = PARCELA.exec(linha)
    if (parcela) atual.parcela = `Parcela ${Number(parcela[1])} de ${Number(parcela[2])}`
    else if (!atual.descricao) atual.descricao = semCidade(linha)
  }
  return { compras, topo, comecoCortado }
}

const nomesIguais = (a: string, b: string) => {
  const [x, y] = [a, b].map((t) => semAcento(t).replace(/[^a-z0-9]/g, ''))
  return x === y || (x.length >= 4 && y.length >= 4 && x.slice(0, 4) === y.slice(0, 4))
}

const combina = (a: CompraLida, b: CompraLida) =>
  (a.valor === null || b.valor === null || a.valor === b.valor) &&
  (!a.data || !b.data || a.data === b.data) &&
  (!a.descricao || !b.descricao || nomesIguais(a.descricao, b.descricao)) &&
  // Sem nada que as ligue, duas incompletas não são a mesma.
  ((a.valor !== null && a.valor === b.valor) || (a.descricao !== '' && b.descricao !== ''))

/** Quantas compras do fim de um print são as do começo do outro. */
function emComum(antes: CompraLida[], depois: CompraLida[]): number {
  for (let n = Math.min(antes.length, depois.length); n > 0; n--) {
    if (depois.slice(0, n).every((compra, i) => combina(antes[antes.length - n + i], compra))) return n
  }
  return 0
}

/** Cada lado pode ter vindo cortado: fica com o que cada um leu. */
function unir(a: CompraLida, b: CompraLida): CompraLida {
  const comValor = a.valor !== null ? a : b
  return {
    data: a.data ?? b.data,
    descricao: a.descricao || b.descricao,
    valor: comValor.valor,
    estorno: a.estorno && b.estorno,
    parcela: a.parcela ?? b.parcela,
    conferir: a.conferir && b.conferir,
  }
}

const primeiraData = (p: Print) => p.compras.find((c) => c.data)?.data ?? ''

/** Quanto um print continua o outro: as compras em comum ou, pelo menos, a última dele cortada no topo do seguinte. */
function ligacao(antes: Print, depois: Print): number {
  const comuns = emComum(antes.compras, depois.compras)
  if (comuns > 0) return comuns
  const ultima = antes.compras.at(-1)?.descricao
  return ultima && depois.topo.some((linha) => linha !== '' && nomesIguais(linha, ultima)) ? 0.5 : 0
}

/** O celular nem sempre entrega as fotos na ordem em que foram tiradas: a ordem sai das compras em comum e das datas. */
function emOrdem(prints: Print[]): Print[] {
  const restantes = [...prints].sort((a, b) => primeiraData(b).localeCompare(primeiraData(a)))
  const comeco = restantes.findIndex((p) => primeiraData(p) === primeiraData(restantes[0]) && !restantes.some((outro) => outro !== p && ligacao(outro, p) > 0))
  const ordem = restantes.splice(Math.max(comeco, 0), 1)
  while (restantes.length > 0) {
    const ligacoes = restantes.map((p) => ligacao(ordem.at(-1)!, p))
    const maior = Math.max(...ligacoes)
    ordem.push(...restantes.splice(maior > 0 ? ligacoes.indexOf(maior) : 0, 1))
  }
  return ordem
}

/** Junta os prints rolados da mesma fatura, contando uma vez só o que aparece em dois seguidos. */
export function juntarPrints(textos: string[], hoje: string): LeituraDosPrints {
  const prints = textos.map((t) => lerPrint(t, hoje)).filter((p) => p.compras.length > 0)
  if (prints.length === 0) return { compras: [], buracos: 0, comecoCortado: false }

  const [primeiro, ...outros] = emOrdem(prints)
  let compras = primeiro.compras
  let buracos = 0
  for (const print of outros) {
    const anterior = { ...primeiro, compras }
    if (ligacao(anterior, print) === 0) buracos++
    const n = emComum(compras, print.compras)
    const inicio = compras.length - n
    // A data fica acima da compra: cortada no topo, vale a da compra anterior, que a pessoa confere.
    const ultimaData = compras.at(-1)?.data ?? null
    const novas = print.compras.slice(n).map((c) => (c.data ? c : { ...c, data: ultimaData, conferir: true }))
    compras = [...compras.slice(0, inicio), ...compras.slice(inicio).map((c, i) => unir(c, print.compras[i])), ...novas]
  }
  return { compras: compras.map((c) => ({ ...c, conferir: c.conferir || !c.data || !c.descricao || c.valor === null })), buracos, comecoCortado: primeiro.comecoCortado }
}
