// Em produção a Vercel repassa /api para o Render: no mesmo domínio, o navegador não bloqueia o cookie como de terceiros.
const enderecoDoAdmin = () => (import.meta.env.PROD ? '/api' : import.meta.env.VITE_URL_DA_API)

/** O endereço completo da área admin, para quem chama de fora do navegador (o widget do iPhone). */
export const enderecoAbsolutoDoAdmin = () => new URL(`${enderecoDoAdmin()}/admin`, window.location.origin).href

/**
 * Toda chamada à área admin passa por aqui: o cookie de sessão (HttpOnly, invisível para o JavaScript)
 * vai junto, e o cabeçalho prova para a api que a chamada veio do próprio front.
 * Sem servidor, devolve nulo.
 */
export async function chamarAdmin(caminho: string, opcoes: RequestInit = {}): Promise<Response | null> {
  try {
    return await fetch(`${enderecoDoAdmin()}/admin${caminho}`, {
      ...opcoes,
      credentials: 'include',
      headers: { ...(opcoes.headers as Record<string, string> | undefined), 'X-Hds-Admin': '1' },
    })
  } catch {
    return null
  }
}
