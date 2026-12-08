import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Dialogo } from '../../shared'

export type Aviso = {
  texto: string
  /** Ação rápida dentro do aviso, como "Desfazer". */
  acao?: { rotulo: string; aoClicar: () => void }
  /** Uma escolha que pede atenção, como aplicar a categoria às iguais: abre num modal. */
  pergunta?: { titulo: string; texto: string; confirmar: string; aoConfirmar: () => void }
}

const DURACAO = 6000

/** Aviso no canto superior direito, que some sozinho; se trouxer uma pergunta, ela abre num modal. */
export function AvisoFlutuante({ aviso, aoFechar }: { aviso: Aviso | null; aoFechar: () => void }) {
  const [perguntaRespondida, setPerguntaRespondida] = useState<Aviso | null>(null)
  const pergunta = aviso?.pergunta && perguntaRespondida !== aviso ? aviso.pergunta : undefined

  // Quem chama costuma passar uma função nova a cada render; o tempo conta a partir do aviso, não do render.
  const fechar = useRef(aoFechar)
  useEffect(() => {
    fechar.current = aoFechar
  })

  useEffect(() => {
    if (!aviso || pergunta) return
    const tempo = setTimeout(() => fechar.current(), aviso.acao ? DURACAO + 4000 : DURACAO)
    return () => clearTimeout(tempo)
  }, [aviso, pergunta])

  return (
    <>
      <div className="pointer-events-none fixed top-4 right-4 left-4 z-50 flex justify-end sm:left-auto">
        <AnimatePresence>
          {aviso && (
            <motion.p
              key={aviso.texto}
              role="status"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-4 rounded-xl border border-borda bg-superficie p-4 text-texto"
            >
              <span className="flex flex-col gap-2">
                {aviso.texto}
                {aviso.acao && (
                  <button type="button" onClick={aviso.acao.aoClicar} className="self-start font-medium text-primaria underline underline-offset-4">
                    {aviso.acao.rotulo}
                  </button>
                )}
              </span>
              <button type="button" onClick={aoFechar} aria-label="Fechar aviso" className="ml-auto text-texto-suave hover:text-texto">
                <X aria-hidden className="size-4" />
              </button>
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      {aviso && pergunta && (
        <Dialogo
          rotulo={pergunta.titulo}
          aoFechar={() => setPerguntaRespondida(aviso)}
          cabecalho={<h2 className="text-lg font-semibold">{pergunta.titulo}</h2>}
          className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border"
        >
          <p className="text-texto-suave">{pergunta.texto}</p>
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => setPerguntaRespondida(aviso)} className="rounded-full px-4 py-2 font-medium text-texto-suave hover:bg-fundo hover:text-texto">
              Só esta
            </button>
            <button
              type="button"
              onClick={() => {
                setPerguntaRespondida(aviso)
                pergunta.aoConfirmar()
              }}
              className="rounded-full bg-primaria px-4 py-2 font-medium text-primaria-texto"
            >
              {pergunta.confirmar}
            </button>
          </div>
        </Dialogo>
      )}
    </>
  )
}
