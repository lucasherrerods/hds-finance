import { expect, it } from 'vitest'
import { tituloDoEndereco } from './enderecos'

it.each([
  ['https://sp.exemplo.com.br/sao-paulo/carros/carro-exemplo-1-0-flex-2020-1234567890?lis=1', 'Carro exemplo 1 0 flex 2020'],
  ['https://exemplo.com/mesa_de_jantar.html', 'Mesa de jantar'],
  ['https://exemplo.com/p/1234567890', null],
  ['https://exemplo.com/', null],
  ['nada', null],
])('tira o nome do item de %s', (endereco, titulo) => expect(tituloDoEndereco(endereco)).toBe(titulo))
