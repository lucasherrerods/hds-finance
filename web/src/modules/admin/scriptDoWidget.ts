/**
 * O script do widget para o app Scriptable, no iPhone. Ele leva só o endereço da api: o token do atalho é pedido
 * na primeira vez que o script roda e fica no Keychain do aparelho, nunca no texto do script.
 * Serve na tela de bloqueio (anel, linha e retângulo) e na tela inicial (pequeno).
 * O parâmetro do widget "discreto" troca os valores em R$ por porcentagem.
 */
export function scriptDoWidget(enderecoDaApi: string): string {
  return `// hds finance · livre até o fim do mês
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
const moeda = (v) => "R$ " + Math.round(v).toLocaleString("pt-BR")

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
widget.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000)

if (!dados || dados.livre === null) {
  widget.addText(dados ? "Sem movimento no mês" : "hds: sem conexão").font = Font.systemFont(12)
} else {
  const usado = Math.max(0, dados.percentualUsado)
  const livre = discreto ? (100 - Math.min(usado, 100)) + "% livre" : moeda(dados.livre)
  const porDia = discreto ? dados.diasQueFaltam + " dias" : moeda(dados.livrePorDia) + "/dia · " + dados.diasQueFaltam + " dias"

  if (familia === "accessoryInline") {
    widget.addText("Livre " + livre + " · " + dados.diasQueFaltam + " dias")
  } else if (familia === "accessoryCircular") {
    widget.addAccessoryWidgetBackground = true
    const imagem = widget.addImage(anel(Math.min(usado, 100) / 100))
    imagem.centerAlignImage()
  } else {
    const titulo = widget.addText("Livre no mês")
    titulo.font = Font.mediumSystemFont(12)
    titulo.textOpacity = 0.7
    const valor = widget.addText(livre)
    valor.font = Font.boldSystemFont(familia === "accessoryRectangular" ? 20 : 26)
    valor.minimumScaleFactor = 0.6
    const detalhe = widget.addText(porDia)
    detalhe.font = Font.systemFont(12)
    detalhe.textOpacity = 0.7
    if (familia !== "accessoryRectangular") {
      widget.addSpacer(8)
      widget.addText(usado + "% do livre usado").font = Font.systemFont(11)
    }
  }
}

if (config.runsInWidget) Script.setWidget(widget)
else await widget.presentAccessoryRectangular()
Script.complete()

// Anel de pontos: o Scriptable não desenha arco, então cada ponto é um pedaço do círculo.
function anel(proporcao) {
  const tamanho = 120, raio = 48, pontos = 60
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
  desenho.setFont(Font.boldSystemFont(28))
  desenho.setTextColor(Color.white())
  desenho.drawTextInRect(Math.round(proporcao * 100) + "%", new Rect(0, tamanho / 2 - 18, tamanho, 36))
  return desenho.getImage()
}
`
}
