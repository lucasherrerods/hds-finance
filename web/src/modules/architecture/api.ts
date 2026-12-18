export type NumerosPublicos = {
  desde: string
  extratosLidosNaDemo: number
  extratosRecusadosNaDemo: number
  tempoMedioDaLeituraEmMs: number | null
}

/** Só contagens: a rota não sabe nada do que veio nos arquivos. Nulo quando a api não responde. */
export async function buscarNumerosPublicos(): Promise<NumerosPublicos | null> {
  try {
    const resposta = await fetch(`${import.meta.env.VITE_URL_DA_API}/transparencia`)
    return resposta.ok ? ((await resposta.json()) as NumerosPublicos) : null
  } catch {
    return null
  }
}
