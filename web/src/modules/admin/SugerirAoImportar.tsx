import { Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Interruptor } from '../../shared'
import { buscarPreferenciasDaIa, definirPreferenciasDaIa } from './api'

/** A chave que deixa a IA receber os nomes sem categoria a cada importação. Começa desligada e vale para a conta. */
export function SugerirAoImportar({ className = '' }: { className?: string }) {
  const [ligado, setLigado] = useState<boolean | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    void buscarPreferenciasDaIa().then((r) => {
      if (!ativo) return
      if (r.ok) setLigado(r.sugerirAoImportar)
      else setErro(r.mensagem)
    })
    return () => {
      ativo = false
    }
  }, [])

  // Muda na hora e volta atrás se o servidor recusar.
  async function mudar(novo: boolean) {
    setLigado(novo)
    const r = await definirPreferenciasDaIa({ sugerirAoImportar: novo })
    setErro(r.ok ? null : r.mensagem)
    if (!r.ok) setLigado(!novo)
  }

  return (
    <section aria-label="Categorias com IA" className={className}>
      <div className="flex items-center justify-between gap-4">
        <span className="flex items-start gap-3">
          <Sparkles aria-hidden className="mt-0.5 size-5 shrink-0 text-primaria" />
          <span className="flex flex-col gap-1">
            <h2 className="font-semibold">Sugerir categorias ao importar</h2>
            <span className="max-w-[60ch] text-sm text-texto-suave">
              Ao incluir um extrato, os nomes dos lugares sem categoria vão para o Gemini, do Google, e voltam com uma sugestão. Valores, datas e Pix para pessoas não vão, e nada muda sem você aceitar.
            </span>
          </span>
        </span>
        <Interruptor rotulo="Sugerir categorias ao importar" ligado={ligado ?? false} desativado={ligado === null} aoMudar={(novo) => void mudar(novo)} />
      </div>
      {erro && (
        <p role="alert" className="text-saida">
          {erro}
        </p>
      )}
    </section>
  )
}
