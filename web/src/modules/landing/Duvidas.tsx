import { ChevronDown } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useState } from 'react'

const perguntas = [
  {
    pergunta: 'O hds finance é gratuito?',
    resposta: 'Sim. É um projeto pessoal, sem plano pago e sem anúncio. Para testar, nem precisa de conta.',
  },
  {
    pergunta: 'Preciso conectar minha conta bancária?',
    resposta: 'Não. Você exporta o extrato no app do próprio banco e envia o arquivo. Login e senha do banco nunca passam por aqui.',
  },
  {
    pergunta: 'Quais bancos e arquivos funcionam?',
    resposta: 'Extrato da conta do Inter em OFX ou CSV, do Nubank, do Banco do Brasil e do Santander em CSV e do Itaú em PDF, até 2 MB no total. Dá para mandar vários meses de uma vez.',
  },
  {
    pergunta: 'Meu extrato fica guardado?',
    resposta:
      'Só se você quiser. Testando sem conta, o arquivo é lido em memória e descartado assim que o resumo fica pronto, e o último arquivo fica só no seu navegador por 7 dias. Entrando com o Google, o que você incluir fica guardado na sua conta até você apagar.',
  },
  {
    pergunta: 'O que aparece depois do envio?',
    resposta: 'Quanto entrou, saiu e sobrou em cada mês, os gastos por categoria, a evolução dos meses, as transações e um PDF do fechamento para baixar ou compartilhar.',
  },
]

/** Título à esquerda e as perguntas à direita, cada uma abrindo a própria resposta. */
export function Duvidas() {
  return (
    <section id="duvidas" aria-labelledby="duvidas-titulo" className="mx-auto grid max-w-6xl scroll-mt-20 gap-8 px-6 py-16 lg:grid-cols-12 lg:gap-16">
      <div className="flex flex-col gap-2 lg:col-span-5">
        <h2 id="duvidas-titulo" className="text-3xl leading-tight font-bold tracking-[-0.02em] sm:text-4xl">
          Antes de começar
        </h2>
        <p className="text-lg text-texto-suave">Tire suas dúvidas sobre o envio do extrato e o que acontece com ele.</p>
      </div>
      <div className="divide-y divide-borda border-y border-borda lg:col-span-7">
        {perguntas.map((p) => (
          <Pergunta key={p.pergunta} {...p} />
        ))}
      </div>
    </section>
  )
}

const SUAVE = [0.22, 1, 0.36, 1] as const

/** A resposta cresce de altura e aparece; quem pede menos movimento vê só abrir. */
function Pergunta({ pergunta, resposta }: { pergunta: string; resposta: string }) {
  const [aberta, setAberta] = useState(false)
  const id = useId()

  return (
    <div>
      <h3>
        <button
          type="button"
          aria-expanded={aberta}
          aria-controls={id}
          onClick={() => setAberta(!aberta)}
          className="flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left font-medium outline-none transition-colors hover:text-primaria focus-visible:text-primaria"
        >
          {pergunta}
          <motion.span aria-hidden animate={{ rotate: aberta ? 180 : 0 }} transition={{ duration: 0.3, ease: SUAVE }} className="shrink-0">
            <ChevronDown className="size-5 text-texto-suave opacity-70" />
          </motion.span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {aberta && (
          <motion.div
            id={id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: SUAVE }}
            className="overflow-hidden"
          >
            <motion.p
              initial={{ y: -8 }}
              animate={{ y: 0 }}
              exit={{ y: -8 }}
              transition={{ duration: 0.35, ease: SUAVE }}
              className="max-w-[60ch] pb-5 leading-relaxed text-texto-suave"
            >
              {resposta}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
