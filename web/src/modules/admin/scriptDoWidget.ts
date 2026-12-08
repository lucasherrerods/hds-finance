/**
 * O script do widget para o app Scriptable, no iPhone. Ele leva só o endereço da api: o token do atalho é pedido
 * na primeira vez que o script roda e fica no Keychain do aparelho, nunca no texto do script.
 * Destaca quanto ainda dá para gastar hoje, com o livre do mês embaixo.
 * Serve na tela de bloqueio (anel, linha e retângulo) e na tela inicial (pequeno).
 * O parâmetro do widget "discreto" troca os valores em R$ por porcentagem.
 */
export function scriptDoWidget(enderecoDaApi: string): string {
  return `// hds finance · livre hoje e no mês
// Widget do Scriptable para a tela de bloqueio e a tela inicial.
// No parâmetro do widget, escreva "discreto" para esconder os valores em R$.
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

const discreto = (args.widgetParameter || "").toLowerCase().includes("discreto")
const familia = config.widgetFamily || "accessoryRectangular"
const naTelaDeBloqueio = familia.startsWith("accessory")
const moeda = (v) => "R$ " + Math.round(Math.abs(v)).toLocaleString("pt-BR")
const texto = naTelaDeBloqueio ? Color.white() : Color.dynamic(new Color("#19191a"), new Color("#ecf0f5"))
const destaque = naTelaDeBloqueio ? Color.white() : Color.dynamic(new Color("#1d4593"), new Color("#5585e0"))
const alerta = naTelaDeBloqueio ? Color.white() : Color.dynamic(new Color("#b42318"), new Color("#f97066"))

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
    widget.setPadding(14, 14, 14, 14)
    rotulo(widget, passou ? "ACIMA HOJE" : "LIVRE HOJE")
    widget.addSpacer(2)
    linha(widget, hoje, 26, 1, true, passou ? alerta : texto)
    widget.addSpacer(6)
    widget.addImage(barra(usadoHoje, 130, 6))
    widget.addSpacer(4)
    if (!discreto) linha(widget, "gastou " + moeda(dados.gastoDeHoje) + " de " + moeda(dados.limiteDeHoje), 11, 0.7)
    widget.addSpacer()
    rotulo(widget, "LIVRE NO MÊS")
    linha(widget, mes, 15, 1, true)
    linha(widget, (discreto ? "" : moeda(dados.livrePorDia) + "/dia · ") + dados.diasQueFaltam + " dias", 11, 0.7)
  }
}

if (config.runsInWidget) Script.setWidget(widget)
else await widget.presentAccessoryRectangular()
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
