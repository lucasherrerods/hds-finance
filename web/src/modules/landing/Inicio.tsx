import { ArrowDownLeft, ArrowRight, ArrowUpRight, Check } from 'lucide-react'
import { motion } from 'motion/react'
import { Link } from 'react-router'
import { Dinheiro, formatarMes, formatarMoeda, formatarMoedaComSinal, IconeDoBanco, nomesDosBancos, type NomeDoBanco } from '../../shared'
import { mesDeExemplo } from './exemplo'

const SUAVE = [0.22, 1, 0.36, 1] as const

const garantias = ['Grátis, sem cadastro para testar e sem a senha do banco.', 'O arquivo é lido na hora e descartado.']

const maioresCategorias = [...mesDeExemplo.gastosPorCategoria].sort((a, b) => b.valor - a.valor).slice(0, 3)

/** Título, uma frase, um botão e, ao lado, o mês de exemplo. */
export function Inicio() {
  return (
    <section id="inicio" className="mx-auto grid max-w-6xl items-center gap-12 px-6 pt-16 pb-24 md:pt-24 lg:grid-cols-12 lg:gap-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: SUAVE }}
        className="flex flex-col gap-6 lg:col-span-6"
      >
        <h1 className="text-5xl leading-[1.05] font-bold tracking-[-0.03em] sm:text-6xl">Pra onde foi o seu dinheiro esse mês?</h1>
        <p className="max-w-[48ch] text-lg leading-relaxed text-texto-suave">
          Manda o extrato do seu banco e vê quanto entrou, quanto saiu e onde foi parar o resto.
        </p>
        <Link
          to="/testar"
          className="group flex w-fit items-center gap-2 rounded-full bg-primaria px-6 py-3 font-semibold text-primaria-texto transition-transform hover:-translate-y-0.5"
        >
          Testar com meu extrato
          <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
        </Link>
        <ul className="flex flex-col gap-2 text-sm text-texto-suave">
          {garantias.map((g) => (
            <li key={g} className="flex items-center gap-2">
              <Check aria-hidden className="size-4 text-primaria opacity-70" />
              {g}
            </li>
          ))}
        </ul>
        <BancosAceitos />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.15, ease: SUAVE }}
        className="lg:col-span-6"
      >
        <MesDeExemplo />
      </motion.div>
    </section>
  )
}

const bancosAceitos = Object.keys(nomesDosBancos) as NomeDoBanco[]

/** Os selos entram um a um, com uma mola, e sobem um pouco ao passar o mouse. */
function BancosAceitos() {
  return (
    <div className="flex flex-col gap-3">
      <span className="text-sm text-texto-suave">Aceita extratos do</span>
      <motion.ul
        aria-label="Bancos aceitos"
        initial="escondido"
        animate="visivel"
        variants={{ visivel: { transition: { delayChildren: 0.5, staggerChildren: 0.08 } } }}
        className="flex flex-wrap items-center gap-3"
      >
        {bancosAceitos.map((banco) => (
          <motion.li
            key={banco}
            title={nomesDosBancos[banco]}
            variants={{
              escondido: { opacity: 0, y: 12, scale: 0.6, rotate: -8 },
              visivel: { opacity: 1, y: 0, scale: 1, rotate: 0, transition: { type: 'spring', stiffness: 420, damping: 18 } },
            }}
            whileHover={{ y: -4, scale: 1.08, transition: { type: 'spring', stiffness: 500, damping: 15 } }}
            className="cursor-default"
          >
            <IconeDoBanco banco={banco} />
            <span className="sr-only">{nomesDosBancos[banco]}</span>
          </motion.li>
        ))}
      </motion.ul>
    </div>
  )
}

/** O mês de exemplo, com dados fictícios: na página inicial e ao lado da entrada da conta. */
export function MesDeExemplo() {
  return (
    <figure aria-label="Exemplo de um mês" className="flex flex-col gap-4">
      <div className="flex flex-col gap-6 rounded-2xl bg-superficie p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <span className="flex flex-col gap-1">
            <span className="text-sm text-texto-suave">Exemplo · {formatarMes(mesDeExemplo.ano, mesDeExemplo.mes)}</span>
            <span className="text-lg font-semibold">Sobrou no mês</span>
          </span>
          <span className="text-3xl font-bold tracking-tight tabular-nums"><Dinheiro>{formatarMoedaComSinal(mesDeExemplo.resultado, 'entrada')}</Dinheiro></span>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Numero icone={<ArrowDownLeft className="size-4 opacity-70" />} rotulo="Entrou" cor="text-entrada">
            {formatarMoedaComSinal(mesDeExemplo.entradas, 'entrada')}
          </Numero>
          <Numero icone={<ArrowUpRight className="size-4 opacity-70" />} rotulo="Saiu" cor="text-saida">
            {formatarMoedaComSinal(mesDeExemplo.saidas, 'saida')}
          </Numero>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm text-texto-suave">Onde mais gastou</span>
          <ul className="flex flex-col divide-y divide-borda">
            {maioresCategorias.map((c) => (
              <li key={c.categoria} className="flex items-center justify-between gap-4 py-3">
                <span>{c.categoria}</span>
                <span className="font-semibold tabular-nums">{formatarMoeda(c.valor)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption className="text-center text-sm text-texto-suave">Dados fictícios. Com o seu extrato, vem o mês de verdade.</figcaption>
    </figure>
  )
}

type NumeroProps = { icone: React.ReactNode; rotulo: string; cor: string; children: string }

function Numero({ icone, rotulo, cor, children }: NumeroProps) {
  return (
    <span className="flex flex-col gap-1 rounded-xl bg-fundo p-4">
      <span className="flex items-center gap-2 text-sm text-texto-suave">
        {icone} {rotulo}
      </span>
      <span className={`font-semibold tabular-nums ${cor}`}>{children}</span>
    </span>
  )
}
