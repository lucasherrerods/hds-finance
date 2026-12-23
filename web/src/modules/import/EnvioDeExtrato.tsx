import { Carregando } from '../../shared'
import { FileCheck2, FileUp, FlaskConical, History, RotateCcw, Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState, type DragEvent, type FormEvent } from 'react'
import { enviarExtrato, type ResumoDoExtrato } from './api'
import { esquecerArquivos, lerArquivosSalvos, PRAZO_EM_DIAS, salvarArquivos, type ArquivosSalvos } from './arquivosSalvos'
import { EtapasDaImportacao } from './EtapasDaImportacao'
import { extratoDeExemplo } from './extratoDeExemplo'

type Props = { aoResumir: (resumo: ResumoDoExtrato, arquivos: File[]) => void }

export function EnvioDeExtrato({ aoResumir }: Props) {
  const [arquivos, setArquivos] = useState<File[]>([])
  const [arrastando, setArrastando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<{ mensagem: string; arquivos: File[]; guardar: boolean } | null>(null)
  const [salvos, setSalvos] = useState<ArquivosSalvos | null>(null)

  useEffect(() => {
    let ativo = true
    void lerArquivosSalvos().then((lidos) => ativo && setSalvos(lidos))
    return () => {
      ativo = false
    }
  }, [])

  function escolher(novos: FileList | null | undefined) {
    setArquivos(Array.from(novos ?? []))
    setErro(null)
  }

  function soltar(evento: DragEvent) {
    evento.preventDefault()
    setArrastando(false)
    escolher(evento.dataTransfer.files)
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (arquivos.length > 0) void resumir(arquivos)
  }

  /** O extrato de exemplo não é guardado: só o que a pessoa escolheu. */
  async function resumir(escolhidos: File[], guardar = true) {
    setEnviando(true)
    setErro(null)
    const resultado = await enviarExtrato(escolhidos)
    setEnviando(false)

    if (!resultado.ok) return setErro({ mensagem: resultado.mensagem, arquivos: escolhidos, guardar })
    if (guardar) await salvarArquivos(escolhidos)
    aoResumir(resultado.resumo, escolhidos)
  }

  async function esquecer() {
    await esquecerArquivos()
    setSalvos(null)
  }

  const temArquivo = arquivos.length > 0
  const Icone = temArquivo ? FileCheck2 : FileUp

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <AnimatePresence>
        {salvos && !enviando && (
          <motion.section
            aria-label="Último extrato"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            className="flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-4 sm:flex-row sm:items-center"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primaria-suave text-primaria">
              <History aria-hidden className="size-5" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-medium break-all">{salvos.arquivos.map((a) => a.name).join(', ')}</span>
              <span className="text-sm text-texto-suave">Guardado neste navegador até {salvos.ate.toLocaleDateString('pt-BR')}</span>
            </span>
            <span className="flex gap-2">
              <button
                type="button"
                onClick={() => void resumir(salvos.arquivos)}
                className="flex h-10 items-center gap-2 rounded-full border border-borda px-4 text-sm font-medium transition-colors hover:border-primaria"
              >
                <RotateCcw aria-hidden className="size-4 opacity-70" />
                Importar de novo
              </button>
              <button
                type="button"
                onClick={() => void esquecer()}
                aria-label="Esquecer o arquivo guardado"
                title="Esquecer"
                className="grid size-10 place-items-center rounded-full text-texto-suave transition-colors hover:bg-fundo hover:text-saida"
              >
                <Trash2 aria-hidden className="size-4" />
              </button>
            </span>
          </motion.section>
        )}
      </AnimatePresence>
      <motion.label
        htmlFor="extrato"
        data-testid="area-do-arquivo"
        onDragOver={(e) => {
          e.preventDefault()
          setArrastando(true)
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={soltar}
        animate={{ scale: arrastando ? 1.02 : 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
        className={`relative isolate flex cursor-pointer flex-col items-center gap-4 overflow-hidden rounded-3xl border-2 border-dashed px-6 py-12 text-center sm:py-20 transition-colors ${
          arrastando ? 'border-primaria bg-primaria-suave' : 'border-borda bg-superficie hover:border-primaria'
        }`}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute -top-24 left-1/2 -z-10 size-72 -translate-x-1/2 rounded-full bg-brilho blur-3xl"
        />
        <motion.span
          key={temArquivo ? 'escolhido' : 'vazio'}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 500, damping: 20 }}
          className="grid size-16 place-items-center rounded-2xl border border-primaria/30 bg-primaria-suave text-primaria"
        >
          <Icone aria-hidden className="size-7" />
        </motion.span>
        {temArquivo ? (
          <span className="text-xl font-semibold tracking-tight break-all">{arquivos.map((a) => a.name).join(', ')}</span>
        ) : (
          <span className="text-xl font-semibold tracking-tight">Arrasta os arquivos pra cá</span>
        )}
        <span className="text-texto-suave">
          {temArquivo ? 'Clique para trocar os arquivos.' : 'Ou clique para escolher um ou mais. Extratos do Inter (.ofx ou .csv), do Nubank, do Banco do Brasil e do Santander (.csv) e do Itaú (.pdf), até 2 MB no total.'}
        </span>
        <input
          id="extrato"
          type="file"
          accept=".ofx,.csv,.pdf"
          multiple
          onChange={(e) => escolher(e.target.files)}
          className="sr-only"
        />
      </motion.label>
      <p className="text-sm text-texto-suave">
        O servidor não guarda nada. O arquivo fica salvo só neste navegador por {PRAZO_EM_DIAS} dias, para você importar de novo.
      </p>
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap">
        <button
          type="submit"
          disabled={!temArquivo || enviando}
          className="rounded-full bg-primaria px-6 py-3 font-semibold text-primaria-texto transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50"
        >
          {enviando ? 'Fazendo as contas…' : 'Ver resumo'}
        </button>
        <button
          type="button"
          disabled={enviando}
          onClick={() => void resumir([extratoDeExemplo(new Date())], false)}
          className="flex items-center justify-center gap-2 rounded-full border border-borda bg-superficie px-6 py-3 font-medium transition-colors hover:border-primaria disabled:opacity-50"
        >
          <FlaskConical aria-hidden className="size-4 opacity-70" />
          Testar com dados fictícios
        </button>
      </div>
      {enviando && (
        <div className="flex flex-col gap-4">
          <Carregando rotulo="Isso leva poucos segundos." className="py-4" />
          <EtapasDaImportacao />
        </div>
      )}
      {erro && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-saida/40 bg-superficie p-4">
          <p role="alert" className="text-saida">
            {erro.mensagem}
          </p>
          <button
            type="button"
            onClick={() => void resumir(erro.arquivos, erro.guardar)}
            className="flex h-10 items-center gap-2 rounded-full border border-borda px-4 text-sm font-medium transition-colors hover:border-primaria"
          >
            <RotateCcw aria-hidden className="size-4 opacity-70" />
            Tentar de novo
          </button>
        </div>
      )}
    </form>
  )
}
