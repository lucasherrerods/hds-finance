export const nomeDoEndereco = (endereco: string) => (URL.canParse(endereco) ? new URL(endereco).hostname.replace(/^www\./, '') : endereco)

/** "…/jeep-compass-2025-1559680312" vira "Jeep compass 2025". Nulo quando o endereço não traz um nome. */
export function tituloDoEndereco(endereco: string): string | null {
  if (!URL.canParse(endereco)) return null
  const trecho = new URL(endereco).pathname.split('/').filter(Boolean).at(-1) ?? ''
  const palavras = trecho
    .replace(/\.\w{2,5}$/, '')
    .split(/[-_]+/)
    .filter((p) => p && !/^\d{7,}$/.test(p) && !p.includes('%'))
  if (palavras.filter((p) => /[a-z]{2,}/i.test(p)).length < 2) return null
  const nome = palavras.join(' ')
  return nome[0].toUpperCase() + nome.slice(1)
}
