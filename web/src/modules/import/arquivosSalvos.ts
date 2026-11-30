/**
 * O último extrato enviado na demonstração, guardado só neste navegador (IndexedDB) por sete dias,
 * para a pessoa poder importar de novo sem procurar o arquivo. Nunca vai para o servidor nem para o localStorage.
 * Sem IndexedDB (navegação privada em alguns navegadores, testes), nada é guardado e nada quebra.
 */
export const PRAZO_EM_DIAS = 7
const PRAZO_EM_MS = PRAZO_EM_DIAS * 24 * 60 * 60 * 1000

const BANCO = 'hds-finance'
const LOJA = 'extrato'
const CHAVE = 'ultimo'

type Registro = { arquivos: { nome: string; tipo: string; conteudo: Blob }[]; salvoEm: number }
export type ArquivosSalvos = { arquivos: File[]; ate: Date }

export const salvoAte = (salvoEm: number) => new Date(salvoEm + PRAZO_EM_MS)
export const valeAinda = (salvoEm: number, agora: Date) => agora.getTime() <= salvoEm + PRAZO_EM_MS

export async function salvarArquivos(arquivos: File[], agora = new Date()) {
  const registro: Registro = {
    arquivos: arquivos.map((a) => ({ nome: a.name, tipo: a.type, conteudo: a })),
    salvoEm: agora.getTime(),
  }
  await usarLoja('readwrite', (loja) => loja.put(registro, CHAVE))
}

/** O que foi guardado, ou null se não há nada ou passou do prazo (e aí apaga). */
export async function lerArquivosSalvos(agora = new Date()): Promise<ArquivosSalvos | null> {
  const registro = (await usarLoja('readonly', (loja) => loja.get(CHAVE))) as Registro | undefined
  if (!registro) return null
  if (!valeAinda(registro.salvoEm, agora)) {
    await esquecerArquivos()
    return null
  }
  return {
    arquivos: registro.arquivos.map((a) => new File([a.conteudo], a.nome, { type: a.tipo })),
    ate: salvoAte(registro.salvoEm),
  }
}

export async function esquecerArquivos() {
  await usarLoja('readwrite', (loja) => loja.delete(CHAVE))
}

async function usarLoja(modo: IDBTransactionMode, pedir: (loja: IDBObjectStore) => IDBRequest): Promise<unknown> {
  try {
    const banco = await abrir()
    if (!banco) return undefined
    return await new Promise((resolver, rejeitar) => {
      const pedido = pedir(banco.transaction(LOJA, modo).objectStore(LOJA))
      pedido.onsuccess = () => resolver(pedido.result)
      pedido.onerror = () => rejeitar(pedido.error)
    }).finally(() => banco.close())
  } catch {
    return undefined
  }
}

function abrir(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((resolver) => {
    const pedido = indexedDB.open(BANCO, 1)
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(LOJA)
    pedido.onsuccess = () => resolver(pedido.result)
    pedido.onerror = () => resolver(null)
  })
}
