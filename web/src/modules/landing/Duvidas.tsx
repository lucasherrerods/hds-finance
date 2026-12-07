import { ChevronDown } from 'lucide-react'

const perguntas = [
  {
    pergunta: 'O hds finance é gratuito?',
    resposta: 'Sim. É um projeto pessoal, sem plano pago, sem cadastro e sem anúncio.',
  },
  {
    pergunta: 'Preciso conectar minha conta bancária?',
    resposta: 'Não. Você exporta o extrato no app do próprio banco e envia o arquivo. Login e senha do banco nunca passam por aqui.',
  },
  {
    pergunta: 'Quais bancos e arquivos funcionam?',
    resposta: 'Extrato da conta do Inter em OFX ou CSV e extrato da conta do Nubank em CSV, até 2 MB no total. Dá para mandar vários meses de uma vez.',
  },
  {
    pergunta: 'Meu extrato fica guardado?',
    resposta:
      'No servidor, não: o arquivo é lido em memória e descartado assim que o resumo fica pronto. No seu navegador, o último arquivo fica por 7 dias para você ver de novo, e o botão "Esquecer" apaga na hora.',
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
          <details key={p.pergunta} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-medium outline-none focus-visible:text-primaria [&::-webkit-details-marker]:hidden">
              {p.pergunta}
              <ChevronDown aria-hidden className="size-5 shrink-0 text-texto-suave opacity-70 transition-transform group-open:rotate-180" />
            </summary>
            <p className="max-w-[60ch] pb-5 leading-relaxed text-texto-suave">{p.resposta}</p>
          </details>
        ))}
      </div>
    </section>
  )
}
