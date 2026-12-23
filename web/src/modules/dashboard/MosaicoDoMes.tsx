import { motion } from 'motion/react'
import { useId, useState } from 'react'
import { corDoLugar, formatarMoeda, Rosca, textoSobreOLugar } from '../../shared'
import { Abas } from './Abas'
import type { GrupoDoMes } from './gruposDoMes'
import { IconeDaCategoria } from './IconeDaCategoria'
import { mosaico, partesDoMes } from './mosaico'

const PROPORCAO = 1.4
const VISTAS = [
  { chave: 'anel', rotulo: 'Anel' },
  { chave: 'mosaico', rotulo: 'Mosaico' },
]

/** O peso de cada grupo no mês, em anel ou em blocos. As cores são as mesmas da lista ao lado, onde os valores estão escritos. */
export function MosaicoDoMes({ grupos }: { grupos: GrupoDoMes[] }) {
  const [vista, setVista] = useState('anel')
  const idDoPainel = useId()
  const partes = partesDoMes(grupos)
  if (partes.length === 0) return null
  const blocos = mosaico(partes.map((p) => p.valor), PROPORCAO)

  return (
    <section aria-label="Peso de cada grupo" className="flex flex-col items-center gap-4 lg:sticky lg:top-32">
      <div id={idDoPainel} role="tabpanel" className="grid w-full place-items-center" style={{ aspectRatio: PROPORCAO }}>
        {vista === 'anel' ? (
          <Rosca
            className="h-full aspect-square"
            fatias={partes.map((p, i) => ({ rotulo: p.rotulo, valor: p.valor, cor: corDoLugar(i) }))}
            centro={
              <>
                <span className="text-3xl font-bold tracking-tight tabular-nums">{partes[0].percentual}%</span>
                <span className="text-sm text-texto-suave">{partes[0].rotulo}</span>
              </>
            }
          />
        ) : (
          <ul className="relative -m-1 size-[calc(100%+0.5rem)]">
            {partes.map((p, i) => {
              const b = blocos[i]
              // Só o que cabe inteiro: o bloco pequeno perde o ícone e, menor ainda, o percentual.
              const comPercentual = b.largura >= 14 && b.altura >= 13
              const comIcone = comPercentual && b.altura >= 22
              return (
                <motion.li
                  key={p.rotulo}
                  aria-label={`${p.rotulo}: ${p.percentual}%`}
                  title={`${p.rotulo}: ${formatarMoeda(p.valor)}`}
                  className="absolute p-1"
                  style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.largura}%`, height: `${b.altura}%` }}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
                >
                  <span
                    className="flex size-full flex-col justify-end overflow-hidden rounded-2xl p-3"
                    style={{ backgroundColor: corDoLugar(i), color: textoSobreOLugar(i) }}
                  >
                    {comIcone && <IconeDaCategoria categoria={p.rotulo} grupo={p.rotulo} className="mb-auto size-5 shrink-0" />}
                    {comIcone && b.largura >= 34 && <span className="text-sm leading-tight font-medium">{p.rotulo}</span>}
                    {comPercentual && <span className="leading-tight font-bold tabular-nums">{p.percentual}%</span>}
                  </span>
                </motion.li>
              )
            })}
          </ul>
        )}
      </div>
      <Abas rotulo="Como ver os grupos" abas={VISTAS} selecionada={vista} aoSelecionar={setVista} idDoPainel={idDoPainel} />
    </section>
  )
}
