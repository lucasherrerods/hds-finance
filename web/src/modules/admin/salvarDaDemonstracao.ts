import type { ArquivosSalvos } from '../import'
import type { ResultadoDaImportacao } from './api'

type Dependencias = {
  ler: () => Promise<ArquivosSalvos | null>
  enviar: (arquivo: File, fechar: boolean) => Promise<ResultadoDaImportacao>
  esquecer: () => Promise<void>
}

/**
 * Depois de entrar pelo "Salvar na minha conta" da demonstração: o arquivo guardado neste navegador
 * vai para a conta, como um extrato incluído no painel. Só sai daqui porque a pessoa pediu.
 */
export async function salvarDaDemonstracao({ ler, enviar, esquecer }: Dependencias): Promise<string> {
  const salvos = await ler()
  if (!salvos || salvos.arquivos.length === 0) {
    return 'Não achei o extrato da demonstração neste navegador. Inclua o arquivo de novo pelo botão de incluir extrato.'
  }

  let novas = 0
  for (const [indice, arquivo] of salvos.arquivos.entries()) {
    // Só o último pode fechar o mês: antes dele, o histórico ainda está incompleto.
    const resultado = await enviar(arquivo, indice === salvos.arquivos.length - 1)
    if (!resultado.ok) return resultado.mensagem
    novas += resultado.transacoesNovas
  }

  await esquecer()
  return `O extrato da demonstração foi salvo na sua conta: ${novas} ${novas === 1 ? 'transação nova' : 'transações novas'}.`
}
