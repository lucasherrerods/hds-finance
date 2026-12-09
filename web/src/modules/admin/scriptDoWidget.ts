/**
 * O script do widget para o app Scriptable, no iPhone. Ele leva só o endereço da api: o token do atalho é pedido
 * na primeira vez que o script roda e fica no Keychain do aparelho, nunca no texto do script.
 * Destaca quanto ainda dá para gastar hoje, com o livre do mês, a semana e a comparação com o mês passado.
 * Serve na tela de bloqueio (anel, linha e retângulo) e na tela inicial (pequeno, médio e grande).
 * Como fica à vista, mostra só porcentagens e a forma da semana; o parâmetro "valores" mostra os R$.
 */
export function scriptDoWidget(enderecoDaApi: string): string {
  return `// hds finance · livre hoje e no mês
// Widget do Scriptable para a tela de bloqueio e a tela inicial.
// Mostra só porcentagens. No parâmetro do widget, escreva "valores" para ver os R$.
const API = ${JSON.stringify(enderecoDaApi)}
const CHAVE = "hds-finance-token"

if (!Keychain.contains(CHAVE)) {
  const alerta = new Alert()
  alerta.title = "Token do atalho"
  alerta.message = "Cole o token criado no painel. Ele fica só no Keychain deste iPhone."
  alerta.addSecureTextField("hds_...")
  alerta.addAction("Salvar")
  alerta.addCancelAction("Cancelar")
  if ((await alerta.present()) === 0) Keychain.set(CHAVE, alerta.textFieldValue(0).trim())
}

const discreto = !(args.widgetParameter || "").toLowerCase().includes("valores")
const familia = config.widgetFamily || "large"
const naTelaDeBloqueio = familia.startsWith("accessory")
const moeda = (v) => "R$ " + Math.round(Math.abs(v)).toLocaleString("pt-BR")
const texto = naTelaDeBloqueio ? Color.white() : Color.dynamic(new Color("#19191a"), new Color("#ecf0f5"))
const destaque = naTelaDeBloqueio ? Color.white() : Color.dynamic(new Color("#1d4593"), new Color("#5585e0"))
const alerta = naTelaDeBloqueio ? Color.white() : Color.dynamic(new Color("#b42318"), new Color("#f97066"))
// Na tela inicial o widget é sempre escuro, como um cartão.
const escuro = { fundo1: new Color("#0d1424"), fundo2: new Color("#17213a"), texto: new Color("#ecf0f5"), suave: new Color("#ecf0f5", 0.6),
  destaque: new Color("#6f9bff"), trilha: new Color("#ffffff", 0.12), sobe: new Color("#f97066"), desce: new Color("#47c38a"), caixa: new Color("#ffffff", 0.06) }
const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]

let dados = null
try {
  const pedido = new Request(API + "/atalho/resumo")
  pedido.headers = { Authorization: "Bearer " + Keychain.get(CHAVE), "X-Hds-Admin": "1" }
  pedido.timeoutInterval = 60
  const resposta = await pedido.loadJSON()
  if (pedido.response.statusCode === 200) dados = resposta
  // Token revogado: esquece, e a próxima vez que o script rodar no app pede outro.
  if (pedido.response.statusCode === 401) Keychain.remove(CHAVE)
} catch (e) {}

const widget = new ListWidget()
widget.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000)

if (!dados || dados.livre === null) {
  linha(widget, dados ? "Sem movimento no mês" : "hds: sem conexão", 12, 0.7)
} else {
  const passou = dados.restaHoje < 0
  const usadoHoje = dados.limiteDeHoje > 0 ? dados.gastoDeHoje / dados.limiteDeHoje : (dados.gastoDeHoje > 0 ? 1 : 0)
  const hoje = discreto
    ? (passou ? "acima" : Math.max(0, 100 - Math.round(usadoHoje * 100)) + "% livre")
    : (passou ? "+" : "") + moeda(dados.restaHoje)
  const mes = discreto ? (100 - Math.min(Math.max(dados.percentualUsado, 0), 100)) + "% livre" : moeda(dados.livre)

  if (familia === "accessoryInline") {
    widget.addText("Hoje " + (passou ? (discreto ? "acima do limite" : moeda(dados.restaHoje) + " acima") : hoje) + " · mês " + mes)
  } else if (familia === "accessoryCircular") {
    widget.addAccessoryWidgetBackground = true
    const imagem = widget.addImage(anel(usadoHoje, discreto ? Math.round(Math.min(usadoHoje, 1) * 100) + "%" : Math.round(Math.abs(dados.restaHoje)).toString(), passou ? "acima" : "hoje"))
    imagem.centerAlignImage()
  } else if (familia === "accessoryRectangular") {
    const topo = widget.addStack()
    topo.centerAlignContent()
    rotulo(topo, passou ? "ACIMA HOJE" : "LIVRE HOJE")
    topo.addSpacer()
    if (!discreto) rotulo(topo, "de " + moeda(dados.limiteDeHoje))
    linha(widget, hoje, 20, 1, true)
    widget.addSpacer(2)
    widget.addImage(barra(usadoHoje, 150, 5))
    widget.addSpacer(3)
    linha(widget, "Mês " + mes + " · " + dados.diasQueFaltam + " dias", 11, 0.75)
  } else {
    telaInicial(widget, dados, { passou, usadoHoje, hoje, mes })
  }
}

if (config.runsInWidget) Script.setWidget(widget)
else await widget.presentLarge()
Script.complete()

function linha(onde, conteudo, tamanho, opacidade, negrito = false, cor = texto) {
  const t = onde.addText(conteudo)
  t.font = negrito ? Font.boldRoundedSystemFont(tamanho) : Font.systemFont(tamanho)
  t.textColor = cor
  t.textOpacity = opacidade
  t.minimumScaleFactor = 0.6
  t.lineLimit = 1
  return t
}

function rotulo(onde, conteudo) {
  const t = onde.addText(conteudo)
  t.font = Font.semiboldSystemFont(10)
  t.textColor = texto
  t.textOpacity = 0.7
  return t
}

// Tela inicial: pequeno com o anel de hoje; médio com hoje e a semana; grande com tudo, num cartão escuro.
function telaInicial(widget, dados, { passou, usadoHoje, hoje, mes }) {
  const fundo = new LinearGradient()
  fundo.colors = [escuro.fundo1, escuro.fundo2]
  fundo.locations = [0, 1]
  fundo.startPoint = new Point(0, 0)
  fundo.endPoint = new Point(1, 1)
  widget.backgroundGradient = fundo
  widget.setPadding(16, 16, 16, 16)
  const livreDoMes = 1 - Math.min(Math.max(dados.percentualUsado, 0), 100) / 100

  if (familia === "small") {
    cabecalho(widget, "Hoje")
    widget.addSpacer()
    const imagem = widget.addImage(arco(1 - Math.min(usadoHoje, 1), passou ? "acima" : hoje.replace(" livre", ""), passou ? "do limite" : "livre", 110, passou))
    imagem.centerAlignImage()
    widget.addSpacer()
    linha(widget, "Mês " + mes + " · " + dados.diasQueFaltam + " dias", 11, 1, false, escuro.suave).centerAlignText()
    return
  }

  cabecalho(widget, familia === "large" ? "Seus gastos" : "Livre hoje", familia === "large" ? nomeDoMes() : null)
  widget.addSpacer(familia === "large" ? 14 : 8)

  const meio = widget.addStack()
  meio.centerAlignContent()
  const esquerda = meio.addStack()
  esquerda.layoutVertically()
  if (familia === "large") rotuloEscuro(esquerda, passou ? "ACIMA HOJE" : "LIVRE HOJE")
  linha(esquerda, passou ? (discreto ? "Acima" : "+" + moeda(dados.restaHoje)) : hoje, familia === "large" ? 34 : 28, 1, true, passou ? escuro.sobe : escuro.texto)
  esquerda.addSpacer(6)
  comparacao(esquerda, dados.contraMesPassado)
  meio.addSpacer()
  if (familia === "large") meio.addImage(arco(livreDoMes, Math.round(livreDoMes * 100) + "%", "do mês livre", 96, livreDoMes <= 0))
  else meio.addImage(semana(dados.ultimosSeteDias || [], 150, 64, false))

  if (familia === "large") {
    widget.addSpacer()
    widget.addImage(semana(dados.ultimosSeteDias || [], 300, 110, true))
    widget.addSpacer()
    const faixa = widget.addStack()
    faixa.backgroundColor = escuro.caixa
    faixa.cornerRadius = 14
    faixa.setPadding(10, 12, 10, 12)
    numero(faixa, "Hoje", passou ? (discreto ? "acima" : "+" + moeda(dados.restaHoje)) : hoje.replace(" livre", ""), passou ? escuro.sobe : escuro.texto)
    faixa.addSpacer()
    numero(faixa, "Mês livre", discreto ? Math.round(livreDoMes * 100) + "%" : moeda(dados.livre), escuro.desce)
    faixa.addSpacer()
    numero(faixa, "Faltam", dados.diasQueFaltam + " dias", escuro.texto)
  } else {
    widget.addSpacer()
    linha(widget, "Mês " + mes + " · " + dados.diasQueFaltam + " dias", 11, 1, false, escuro.suave)
  }
}

function cabecalho(widget, titulo, direita) {
  const topo = widget.addStack()
  topo.centerAlignContent()
  const icone = topo.addStack()
  icone.size = new Size(26, 26)
  icone.cornerRadius = 8
  icone.backgroundColor = new Color("#6f9bff", 0.18)
  icone.centerAlignContent()
  const simbolo = icone.addImage(SFSymbol.named("wallet.pass.fill").image)
  simbolo.imageSize = new Size(14, 14)
  simbolo.tintColor = escuro.destaque
  topo.addSpacer(8)
  linha(topo, titulo, 14, 1, true, escuro.texto)
  if (direita) {
    topo.addSpacer()
    const pilula = topo.addStack()
    pilula.backgroundColor = escuro.caixa
    pilula.cornerRadius = 10
    pilula.setPadding(4, 10, 4, 10)
    linha(pilula, direita, 11, 1, false, escuro.suave)
  }
}

// Só a direção e a porcentagem, nunca o valor: subir é gastar mais.
function comparacao(onde, contra) {
  if (contra === null || contra === undefined) return
  const sobe = contra > 0
  const cor = contra === 0 ? escuro.suave : sobe ? escuro.sobe : escuro.desce
  const chip = onde.addStack()
  chip.centerAlignContent()
  chip.backgroundColor = new Color(cor.hex, 0.14)
  chip.cornerRadius = 9
  chip.setPadding(3, 8, 3, 8)
  linha(chip, (contra === 0 ? "= " : sobe ? "↗ +" : "↘ ") + contra + "%", 11, 1, true, cor)
  chip.addSpacer(4)
  linha(chip, "vs. mês passado", 11, 1, false, escuro.suave)
}

function numero(onde, nome, valor, cor) {
  const coluna = onde.addStack()
  coluna.layoutVertically()
  linha(coluna, nome, 10, 1, false, escuro.suave)
  linha(coluna, valor, 15, 1, true, cor)
}

function rotuloEscuro(onde, conteudo) {
  const t = linha(onde, conteudo, 10, 1, false, escuro.suave)
  t.font = Font.semiboldSystemFont(10)
}

function nomeDoMes() {
  const nome = new Date().toLocaleDateString("pt-BR", { month: "long" })
  return nome.charAt(0).toUpperCase() + nome.slice(1)
}

// A forma da semana, sem eixo nem valores: cada ponto é o gasto do dia, do mais alto ao mais baixo da própria semana.
function semana(dias, largura, altura, comDias) {
  const desenho = new DrawContext()
  desenho.size = new Size(largura, altura)
  desenho.opaque = false
  desenho.respectScreenScale = true
  if (dias.length < 2) return desenho.getImage()
  const embaixo = comDias ? 20 : 4
  const alturaUtil = altura - embaixo - 8
  const maior = Math.max(...dias, 1)
  // Com os dias embaixo, sobra margem dos lados para o nome do primeiro e do último dia caber.
  const lado = comDias ? 16 : 6
  const pontos = dias.map((v, i) => new Point(lado + (i * (largura - lado * 2)) / (dias.length - 1), 4 + alturaUtil * (1 - v / maior)))

  // O Path do Scriptable não junta caminhos, então a curva é traçada de novo para a área embaixo dela.
  const tracarCurva = () => {
    const caminho = new Path()
    caminho.move(pontos[0])
    for (let i = 1; i < pontos.length; i++) {
      const meio = new Point((pontos[i - 1].x + pontos[i].x) / 2, (pontos[i - 1].y + pontos[i].y) / 2)
      caminho.addQuadCurve(meio, pontos[i - 1])
    }
    caminho.addLine(pontos[pontos.length - 1])
    return caminho
  }
  const curva = tracarCurva()

  const area = tracarCurva()
  area.addLine(new Point(pontos[pontos.length - 1].x, 4 + alturaUtil))
  area.addLine(new Point(pontos[0].x, 4 + alturaUtil))
  area.closeSubpath()
  desenho.addPath(area)
  desenho.setFillColor(new Color("#6f9bff", 0.16))
  desenho.fillPath()

  desenho.addPath(curva)
  desenho.setStrokeColor(escuro.destaque)
  desenho.setLineWidth(3)
  desenho.strokePath()

  pontos.forEach((p, i) => {
    const r = i === pontos.length - 1 ? 5 : 3.5
    desenho.setFillColor(i === pontos.length - 1 ? escuro.texto : escuro.destaque)
    desenho.fillEllipse(new Rect(p.x - r, p.y - r, r * 2, r * 2))
  })

  if (comDias) {
    desenho.setFont(Font.mediumSystemFont(11))
    desenho.setTextColor(escuro.suave)
    desenho.setTextAlignedCenter()
    const hoje = new Date().getDay()
    pontos.forEach((p, i) => desenho.drawTextInRect(DIAS[(hoje - 6 + i + 7) % 7], new Rect(p.x - 18, altura - 16, 36, 14)))
  }
  return desenho.getImage()
}

// Anel cheio de verdade: o arco é feito de pedacinhos de linha, que o Scriptable desenha com espessura.
function arco(proporcao, centro, legenda, tamanho, acima) {
  const desenho = new DrawContext()
  desenho.size = new Size(tamanho, tamanho)
  desenho.opaque = false
  desenho.respectScreenScale = true
  const espessura = tamanho * 0.1, raio = tamanho / 2 - espessura
  const c = new Point(tamanho / 2, tamanho / 2)
  const traco = (de, ate, cor) => {
    const caminho = new Path()
    const passos = Math.max(2, Math.round((ate - de) * 120))
    for (let i = 0; i <= passos; i++) {
      const a = (de + ((ate - de) * i) / passos) * 2 * Math.PI - Math.PI / 2
      const p = new Point(c.x + raio * Math.cos(a), c.y + raio * Math.sin(a))
      i === 0 ? caminho.move(p) : caminho.addLine(p)
    }
    desenho.addPath(caminho)
    desenho.setStrokeColor(cor)
    desenho.setLineWidth(espessura)
    desenho.strokePath()
  }
  traco(0, 1, escuro.trilha)
  const cheio = Math.min(Math.max(proporcao, 0), 1)
  if (cheio > 0) traco(0, cheio, acima ? escuro.sobe : escuro.destaque)
  desenho.setTextAlignedCenter()
  desenho.setTextColor(escuro.texto)
  desenho.setFont(Font.boldRoundedSystemFont(tamanho * 0.24))
  desenho.drawTextInRect(centro, new Rect(0, tamanho / 2 - tamanho * 0.2, tamanho, tamanho * 0.3))
  desenho.setTextColor(escuro.suave)
  desenho.setFont(Font.mediumSystemFont(tamanho * 0.1))
  desenho.drawTextInRect(legenda, new Rect(0, tamanho / 2 + tamanho * 0.1, tamanho, tamanho * 0.14))
  return desenho.getImage()
}

// Barra do dia: cheia quando o gasto de hoje chega ao limite.
function barra(proporcao, largura, altura) {
  const desenho = new DrawContext()
  desenho.size = new Size(largura, altura)
  desenho.opaque = false
  desenho.respectScreenScale = true
  const fundo = new Path()
  fundo.addRoundedRect(new Rect(0, 0, largura, altura), altura / 2, altura / 2)
  desenho.addPath(fundo)
  desenho.setFillColor(new Color("#ffffff", naTelaDeBloqueio ? 0.3 : 0))
  if (!naTelaDeBloqueio) desenho.setFillColor(Color.dynamic(new Color("#dbe1ea"), new Color("#2a2b2d")))
  desenho.fillPath()
  const cheio = Math.max(altura, Math.min(proporcao, 1) * largura)
  const frente = new Path()
  frente.addRoundedRect(new Rect(0, 0, cheio, altura), altura / 2, altura / 2)
  desenho.addPath(frente)
  desenho.setFillColor(proporcao > 1 ? alerta : destaque)
  desenho.fillPath()
  return desenho.getImage()
}

// Anel de pontos: o Scriptable não desenha arco, então cada ponto é um pedaço do círculo.
function anel(proporcao, centro, legenda) {
  const tamanho = 120, raio = 50, pontos = 48
  const desenho = new DrawContext()
  desenho.size = new Size(tamanho, tamanho)
  desenho.opaque = false
  desenho.respectScreenScale = true
  for (let i = 0; i < pontos; i++) {
    const angulo = (i / pontos) * 2 * Math.PI - Math.PI / 2
    const x = tamanho / 2 + raio * Math.cos(angulo) - 4
    const y = tamanho / 2 + raio * Math.sin(angulo) - 4
    desenho.setFillColor(new Color("#ffffff", i / pontos < proporcao ? 1 : 0.25))
    desenho.fillEllipse(new Rect(x, y, 8, 8))
  }
  desenho.setTextAlignedCenter()
  desenho.setTextColor(Color.white())
  desenho.setFont(Font.boldRoundedSystemFont(30))
  desenho.drawTextInRect(centro, new Rect(0, tamanho / 2 - 26, tamanho, 36))
  desenho.setFont(Font.mediumSystemFont(15))
  desenho.drawTextInRect(legenda, new Rect(0, tamanho / 2 + 10, tamanho, 20))
  return desenho.getImage()
}
`
}
