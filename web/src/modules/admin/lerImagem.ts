import type { Worker } from 'tesseract.js'
import nucleo from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'
import idioma from '@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz?url'
import trabalhador from 'tesseract.js/dist/worker.min.js?url'

/**
 * Lê o texto dos prints no próprio navegador: a imagem nunca sai do aparelho, e os arquivos do leitor
 * vêm do nosso site, só quando a pessoa escolhe um print.
 */
export async function lerImagens(imagens: File[], aoAvancar: (lidas: number) => void): Promise<string[]> {
  const { createWorker, OEM, PSM } = await import('tesseract.js')
  const absoluto = (endereco: string) => new URL(endereco, window.location.href).href
  // Quando o leitor não abre, a biblioteca avisa por aqui e a promessa dela nunca termina.
  const leitor = await new Promise<Worker>((abriu, falhou) => {
    createWorker('por', OEM.LSTM_ONLY, {
      workerPath: absoluto(trabalhador),
      corePath: absoluto(nucleo),
      // A biblioteca junta "/por.traineddata.gz" ao endereço; depois do "?", isso não muda o arquivo pedido.
      langPath: `${absoluto(idioma)}?`,
      workerBlobURL: false,
      cacheMethod: 'none',
      errorHandler: falhou,
    }).then(abriu, falhou)
  })
  try {
    // Texto esparso: separa o ícone e a cidade do nome da loja, em vez de juntar tudo numa linha.
    await leitor.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT })
    const textos: string[] = []
    for (const imagem of imagens) {
      textos.push((await leitor.recognize(imagem)).data.text)
      aoAvancar(textos.length)
    }
    return textos
  } finally {
    await leitor.terminate()
  }
}
