const LARGURA = 480
/** O mesmo limite da api. */
const TAMANHO_MAXIMO = 100_000

/** Foto pequena em JPEG, como data URL, para caber na conta. Nula quando o navegador não lê a imagem. */
export async function reduzirFoto(arquivo: File): Promise<string | null> {
  const imagem = await createImageBitmap(arquivo).catch(() => null)
  if (!imagem) return null
  const escala = Math.min(1, LARGURA / Math.max(imagem.width, imagem.height))
  const tela = document.createElement('canvas')
  tela.width = Math.max(1, Math.round(imagem.width * escala))
  tela.height = Math.max(1, Math.round(imagem.height * escala))
  tela.getContext('2d')?.drawImage(imagem, 0, 0, tela.width, tela.height)
  imagem.close()
  for (const qualidade of [0.8, 0.6, 0.4]) {
    const foto = tela.toDataURL('image/jpeg', qualidade)
    if (foto.length <= TAMANHO_MAXIMO) return foto
  }
  return null
}
