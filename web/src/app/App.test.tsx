import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mesesDeExemplo, painelDeExemplo } from '../modules/landing'
import { formatarMes } from '../shared'
import { escolherNoSeletor } from '../testes.seletor'
import { App } from './App'

function abrir(caminho: string) {
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <App />
    </MemoryRouter>,
  )
}

describe('rotas', () => {
  it('a página inicial apresenta o projeto sem o formulário de envio', () => {
    abrir('/')

    expect(screen.getByRole('heading', { level: 1, name: /pra onde foi o seu dinheiro/i })).toBeInTheDocument()
    expect(screen.queryByLabelText(/escolher um ou mais extratos/i)).not.toBeInTheDocument()
  })

  it('a página de teste tem o envio do extrato e o aviso de privacidade', () => {
    abrir('/testar')

    expect(screen.getByRole('heading', { level: 1, name: /solta o extrato aqui/i })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Como exportar o extrato' })).toBeInTheDocument()
    expect(screen.getByLabelText(/escolher um ou mais extratos/i)).toBeInTheDocument()
    expect(screen.getByText(/o servidor não guarda nada: o arquivo é lido em memória/i)).toBeInTheDocument()
  })

  it('um endereço desconhecido volta para a página inicial', () => {
    abrir('/qualquer-coisa')

    expect(screen.getByRole('heading', { level: 1, name: /pra onde foi o seu dinheiro/i })).toBeInTheDocument()
  })
})

describe('âncoras', () => {
  it('ao abrir um endereço com âncora, rola até a seção depois de desenhar a página', () => {
    const rolar = vi.fn()
    Element.prototype.scrollIntoView = rolar

    abrir('/#privacidade')

    expect(rolar).toHaveBeenCalled()
    expect(rolar.mock.contexts[0]).toBe(document.getElementById('privacidade'))
  })
})

describe('área admin', () => {
  const historico = {
    meses: mesesDeExemplo,
    painel: painelDeExemplo,
    transacoes: painelDeExemplo.transacoesRecentes,
    categorias: ['Alimentação', 'Lazer', 'Sem categoria'],
    faturas: [{ vencimento: '2026-11-02', total: 30, gasto: 30, paga: true, compras: [] }],
    saldo: { valor: 10, em: '2026-10-31', informado: true, antesDoHistorico: 0 },
  }

  function respostaPara(url: string, dados: unknown, logado: boolean, dono: boolean) {
    if (url.endsWith('/admin/acesso/sessao')) {
      return logado ? new Response(JSON.stringify({ email: 'ana@exemplo.com', nome: 'Ana Souza', foto: null, dono, desde: '2026-03-14T12:00:00Z' })) : new Response(null, { status: 401 })
    }
    if (url.endsWith('/admin/conta')) return new Response(null, { status: 204 })
    if (url.endsWith('/admin/conta/dados')) return new Response('{"transacoes":[]}')
    if (url.includes('/admin/acesso/')) return new Response(null, { status: 204 })
    if (url.endsWith('/admin/extratos')) {
      return new Response(JSON.stringify({ transacoesNovas: 3, duplicadas: 0, fechamento: 'Nenhum mês completo para fechar.' }))
    }
    if (url.endsWith('/admin/transacoes/categoria') || url.endsWith('/admin/transacoes/oculta')) return new Response(null, { status: 204 })
    if (url.endsWith('/admin/categorias')) return new Response(null, { status: 204 })
    if (url.endsWith('/admin/atalho/tokens')) return new Response(JSON.stringify([]))
    if (url.includes('/admin/transacoes') || url.includes('/admin/meses/')) return new Response(JSON.stringify({ apagadas: 1 }))
    return new Response(JSON.stringify(dados))
  }

  function apiDoAdmin({ dados = historico as unknown, logado = true, dono = true } = {}) {
    const fetchFalso = vi.fn((url: string, _opcoes?: RequestInit) => Promise.resolve(respostaPara(url, dados, logado, dono)))
    vi.stubGlobal('fetch', fetchFalso)
    return fetchFalso
  }

  it('enquanto o histórico carrega, mostra o esqueleto do painel', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    abrir('/painel')

    expect(await screen.findByRole('status')).toHaveTextContent('Lendo o histórico…')
  })

  const chamadas = (fetchFalso: ReturnType<typeof apiDoAdmin>, trecho: string) =>
    fetchFalso.mock.calls.filter(([url]) => url.includes(trecho))

  beforeEach(() => vi.stubGlobal('confirm', () => true))
  afterEach(() => vi.unstubAllGlobals())

  it('o cabeçalho do site leva à entrada, ao lado do teste', () => {
    abrir('/')

    expect(screen.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/entrar')
    expect(screen.getByRole('link', { name: 'Testar agora' })).toHaveAttribute('href', '/testar')
  })

  it('sem sessão, a área da conta manda para a entrada', async () => {
    apiDoAdmin({ logado: false })

    abrir('/painel')

    expect(await screen.findByRole('heading', { level: 1, name: /entre na sua conta/i })).toBeInTheDocument()
  })

  it('leva os endereços antigos de /admin para os novos', async () => {
    abrir('/admin/entrar?erro=1')
    expect(await screen.findByRole('alert')).toHaveTextContent(/não foi possível entrar/i)
  })

  it('a entrada leva ao google pela api e avisa quando a volta falhou', () => {
    vi.stubEnv('VITE_URL_DA_API', 'http://api.test')
    abrir('/entrar?erro=1')

    expect(screen.getByRole('link', { name: /entrar com o google/i })).toHaveAttribute('href', 'http://api.test/admin/google/entrar')
    expect(screen.getByRole('alert')).toHaveTextContent(/não foi possível entrar/i)
    vi.unstubAllEnvs()
  })

  it('logado, abre com o histórico guardado e o botão de incluir extrato', async () => {
    apiDoAdmin()

    abrir('/painel')

    expect(await screen.findByRole('heading', { level: 1, name: /outubro de 2026/i }, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.queryByText('Seu histórico')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Política de Privacidade' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Saldo da conta' })).toHaveTextContent(/R\$\s10,00/)
    expect(screen.getByLabelText(/incluir extrato/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /trocar extrato/i })).not.toBeInTheDocument()
  })

  it('incluir extrato soma ao histórico e recarrega', async () => {
    const fetchFalso = apiDoAdmin()
    abrir('/painel')
    await screen.findByRole('heading', { level: 1, name: /outubro de 2026/i }, { timeout: 5000 })

    fireEvent.change(screen.getByLabelText(/incluir extrato/i), { target: { files: [new File(['x'], 'novembro.ofx')] } })

    expect(await screen.findByText(/3 transações novas, 0 já existiam\./)).toBeInTheDocument()
    await vi.waitFor(() => expect(chamadas(fetchFalso, '/admin/historico')).toHaveLength(2))
  })

  it('trocar a categoria vale só para a transação, com a opção de aplicar às iguais', async () => {
    const fetchFalso = apiDoAdmin()
    abrir('/painel/transacoes')

    const [linha] = await screen.findAllByRole('button', { name: /^detalhes de /i }, { timeout: 5000 })
    fireEvent.click(linha)
    fireEvent.click(screen.getByRole('button', { name: /^categoria de /i }))
    fireEvent.click(screen.getByRole('option', { name: 'Lazer' }))

    expect(await screen.findByRole('status')).toHaveTextContent('agora é Lazer')
    expect(chamadas(fetchFalso, '/admin/transacoes/categoria')).toHaveLength(1)
    expect(chamadas(fetchFalso, '/admin/categorias')).toHaveLength(0)

    const pergunta = await screen.findByRole('dialog', { name: 'Aplicar às iguais?' })
    fireEvent.click(within(pergunta).getByRole('button', { name: /aplicar a todas as iguais/i }))
    await vi.waitFor(() => expect(chamadas(fetchFalso, '/admin/categorias')).toHaveLength(1))
    await vi.waitFor(() => expect(chamadas(fetchFalso, '/admin/historico')).toHaveLength(3))
  })

  it('ocultar tira a transação da soma e recarrega', async () => {
    const fetchFalso = apiDoAdmin()
    abrir('/painel/transacoes')

    const [olho] = await screen.findAllByRole('button', { name: /^ocultar /i }, { timeout: 5000 })
    fireEvent.click(olho)

    expect(await screen.findByRole('status')).toHaveTextContent('não entra mais nas somas')
    expect(chamadas(fetchFalso, '/admin/transacoes/oculta')[0][1]).toMatchObject({ method: 'PUT' })
  })

  it('apaga uma transação depois de confirmar', async () => {
    const fetchFalso = apiDoAdmin()
    abrir('/painel/transacoes')

    const [lixeira] = await screen.findAllByRole('button', { name: /^apagar /i }, { timeout: 5000 })
    fireEvent.click(lixeira)

    expect(await screen.findByRole('status')).toHaveTextContent('saiu do histórico')
    expect(chamadas(fetchFalso, '/admin/transacoes/apagar')[0][1]).toMatchObject({ method: 'POST' })
  })

  it('não apaga nada se o admin desistir na confirmação', async () => {
    vi.stubGlobal('confirm', () => false)
    const fetchFalso = apiDoAdmin()
    abrir('/painel/evolucao')

    const [lixeira] = await screen.findAllByRole('button', { name: /^apagar /i }, { timeout: 5000 })
    fireEvent.click(lixeira)

    expect(chamadas(fetchFalso, '/admin/meses/')).toHaveLength(0)
  })

  it('apaga um mês inteiro na evolução', async () => {
    const fetchFalso = apiDoAdmin()
    abrir('/painel/evolucao')

    const [lixeira] = await screen.findAllByRole('button', { name: /^apagar /i }, { timeout: 5000 })
    fireEvent.click(lixeira)

    expect(await screen.findByRole('status')).toHaveTextContent('saiu do histórico')
    expect(chamadas(fetchFalso, '/admin/meses/')[0][1]).toMatchObject({ method: 'DELETE' })
  })

  it('na evolução, escolher um ano muda a tabela', async () => {
    const base = mesesDeExemplo[0]
    const meses = [2024, 2025, 2026].map((ano) => ({ ...base, ano, mes: 5 }))
    apiDoAdmin({ dados: { ...historico, meses } })
    abrir('/painel/evolucao')

    fireEvent.click(await screen.findByRole('tab', { name: '2024' }, { timeout: 5000 }))

    const tabela = within(screen.getByRole('region', { name: 'Resumo por mês' }))
    expect(tabela.getAllByRole('button', { name: /^apagar /i })).toHaveLength(1)
    expect(tabela.queryByText(/saldo/i)).not.toBeInTheDocument()
    expect(tabela.getByRole('button', { name: /2024|\/24/ })).toBeInTheDocument()
  })

  it('na evolução, a tabela mostra o investido antes do que sobrou, com o sinal do resultado', async () => {
    const base = mesesDeExemplo[0]
    const meses = [
      { ...base, ano: 2026, mes: 9, resultado: 300, investimentos: { aplicado: 500, resgatado: 100, aplicadoAcumulado: 400 } },
      { ...base, ano: 2026, mes: 10, resultado: -200, investimentos: { aplicado: 0, resgatado: 0, aplicadoAcumulado: 400 } },
    ]
    apiDoAdmin({ dados: { ...historico, meses } })
    abrir('/painel/evolucao')

    const tabela = within(await screen.findByRole('region', { name: 'Resumo por mês' }, { timeout: 5000 }))
    const titulos = tabela.getAllByRole('columnheader').map((c) => c.textContent)
    expect(titulos.indexOf('Investiu')).toBe(titulos.indexOf('Sobrou') - 1)
    expect(tabela.getByText('+R$ 300,00')).toHaveClass('text-entrada')
    expect(tabela.getByText('−R$ 200,00')).toHaveClass('text-saida')
    expect(tabela.getByText('R$ 400,00')).toBeInTheDocument()
  })

  it('com o histórico vazio, convida a incluir o primeiro extrato', async () => {
    apiDoAdmin({ dados: { meses: [], painel: null, transacoes: [], categorias: [] } })

    abrir('/painel')

    expect(await screen.findByRole('heading', { level: 1, name: /nenhum extrato ainda/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/incluir o primeiro extrato/i)).toBeInTheDocument()
  })

  it('o relatório gera do histórico e envia o fechamento para o admin', async () => {
    apiDoAdmin()
    abrir('/painel/relatorio')

    expect(await screen.findByRole('button', { name: /enviar fechamento/i }, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /baixar pdf/i })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Atalho do iPhone' })).toBeInTheDocument()
  })

  it('o relatório sai do mês escolhido', async () => {
    const fetchFalso = apiDoAdmin()
    abrir('/painel/relatorio')
    const primeiro = mesesDeExemplo[0]

    await screen.findByRole('combobox', { name: 'Mês do relatório' }, { timeout: 5000 })
    escolherNoSeletor('Mês do relatório', formatarMes(primeiro.ano, primeiro.mes))
    fireEvent.click(screen.getByRole('button', { name: /baixar pdf/i }))

    const mes = `${primeiro.ano}-${String(primeiro.mes).padStart(2, '0')}`
    await vi.waitFor(() => expect(fetchFalso.mock.calls.some(([url]) => url.endsWith(`/admin/relatorio?mes=${mes}`))).toBe(true))
  })

  it('a aba de cartão mostra as faturas incluídas', async () => {
    apiDoAdmin()
    abrir('/painel')
    const menu = within(await screen.findByRole('navigation', { name: 'Seções do dashboard' }, { timeout: 5000 }))

    fireEvent.click(menu.getByRole('link', { name: 'Cartões' }))

    expect(await screen.findByRole('button', { name: /fatura de novembro de 2026/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sua conta' }))
    expect(screen.getByRole('link', { name: 'Relatório do mês' })).toHaveAttribute('href', '/painel/relatorio')
  })

  it('sem fatura incluída, a aba de cartão ensina a incluir', async () => {
    apiDoAdmin({ dados: { ...historico, faturas: [] } })
    abrir('/painel/cartao')

    expect(await screen.findByText(/nenhuma fatura incluída/i, {}, { timeout: 5000 })).toBeInTheDocument()
  })

  it('sair, no menu da conta, encerra a sessão e volta para a entrada', async () => {
    const fetchFalso = apiDoAdmin()
    abrir('/painel')
    await screen.findByRole('heading', { level: 1, name: /outubro de 2026/i }, { timeout: 5000 })

    expect(screen.queryByRole('button', { name: /^sair$/i })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sua conta' }))
    fireEvent.click(screen.getByRole('button', { name: /^sair$/i }))

    expect(await screen.findByRole('heading', { level: 1, name: /entre na sua conta/i }, { timeout: 5000 })).toBeInTheDocument()
    expect(chamadas(fetchFalso, '/admin/acesso/sair')).toHaveLength(1)
  }, 15000)

  it('o envio por e-mail no relatório aparece só para o dono', async () => {
    apiDoAdmin({ dono: false })
    abrir('/painel/relatorio')
    expect(await screen.findByRole('region', { name: 'Compartilhar' }, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Enviar o fechamento' })).not.toBeInTheDocument()
  })

  it('o perfil, aberto pelo menu da conta, mostra a conta, baixa os dados e apaga a conta depois de confirmar', async () => {
    const fetchFalso = apiDoAdmin()
    URL.createObjectURL = vi.fn(() => 'blob:dados')
    URL.revokeObjectURL = vi.fn()
    abrir('/painel')
    await screen.findByRole('heading', { level: 1, name: /outubro de 2026/i }, { timeout: 5000 })

    fireEvent.click(screen.getByRole('button', { name: 'Sua conta' }))
    expect(screen.queryByRole('button', { name: /baixar meus dados/i })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'Ver perfil' }))

    expect(await screen.findByRole('heading', { level: 1, name: /seu perfil/i }, { timeout: 5000 })).toBeInTheDocument()
    const perfil = within(screen.getByRole('region', { name: 'Quem está conectado' }))
    expect(perfil.getByText('ana@exemplo.com')).toBeInTheDocument()
    expect(perfil.getByText(/ingressou em março de 2026/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /baixar meus dados/i }))
    await vi.waitFor(() => expect(chamadas(fetchFalso, '/admin/conta/dados')).toHaveLength(1))

    vi.spyOn(window, 'confirm').mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: /apagar minha conta/i }))

    expect(await screen.findByRole('heading', { level: 1, name: /entre na sua conta/i })).toBeInTheDocument()
    expect(chamadas(fetchFalso, '/admin/conta').filter(([, opcoes]) => opcoes?.method === 'DELETE')).toHaveLength(1)
  })
})

describe('dashboard', () => {
  const resumo = {
    transacoesNovas: 3,
    duplicadas: 0,
    meses: mesesDeExemplo,
    painel: painelDeExemplo,
    transacoes: painelDeExemplo.transacoesRecentes.map((t, i) => ({ ...t, chave: `t${i}` })),
    categorias: ['Lazer', 'Empréstimos', 'Sem categoria'],
  }

  it('no celular, a barra de baixo leva ao início, às transações e às categorias, e o resto fica no "Mais"', async () => {
    await verResumo()
    const barra = within(screen.getByRole('navigation', { name: 'Atalhos' }))

    expect(barra.getByRole('link', { name: 'Início' })).toHaveAttribute('href', '/dashboard')
    expect(barra.getByRole('link', { name: 'Transações' })).toHaveAttribute('href', '/dashboard/transacoes')
    expect(barra.getByRole('link', { name: 'Categorias' })).toHaveAttribute('href', '/dashboard/categorias')

    fireEvent.click(barra.getByRole('button', { name: 'Mais' }))
    const mais = within(await screen.findByRole('dialog', { name: 'Mais' }))

    expect(mais.getByRole('link', { name: 'Evolução' })).toHaveAttribute('href', '/dashboard/evolucao')
    expect(mais.getByRole('link', { name: 'Investimentos' })).toHaveAttribute('href', '/dashboard/investimentos')
    expect(mais.getByRole('link', { name: 'Relatório' })).toHaveAttribute('href', '/dashboard/relatorio')
    expect(mais.getByRole('button', { name: 'Trocar extrato' })).toBeInTheDocument()
    expect(mais.queryByRole('button', { name: /salvar na minha conta/i })).not.toBeInTheDocument()
  })

  it('a demonstração oferece salvar na conta, indo ao login com o destino de salvar', async () => {
    vi.stubEnv('VITE_URL_DA_API', 'http://api.test')
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    await verResumo()

    fireEvent.click(screen.getByRole('button', { name: 'Mais opções' }))
    fireEvent.click(screen.getByRole('button', { name: /salvar na minha conta/i }))

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('http://api.test/admin/google/entrar?destino=salvar'))
    vi.unstubAllEnvs()
  })

  it('esconde os valores da tela pelo olho do topo', async () => {
    await verResumo()

    fireEvent.click(screen.getByRole('button', { name: 'Esconder valores' }))

    expect(document.documentElement.dataset.valores).toBe('ocultos')
  })

  async function verResumo() {
    vi.stubGlobal('fetch', vi.fn((_url: string, _opcoes?: RequestInit) => Promise.resolve(new Response(JSON.stringify(resumo)))))
    abrir('/testar')
    fireEvent.drop(screen.getByTestId('area-do-arquivo'), { dataTransfer: { files: [new File(['x'], 'outubro.ofx')] } })
    fireEvent.click(screen.getByRole('button', { name: /ver resumo/i }))
    return within(await screen.findByRole('navigation', { name: 'Seções do dashboard' }, { timeout: 5000 }))
  }

  afterEach(() => vi.unstubAllGlobals())

  it('sem extrato enviado, o dashboard volta para a página de envio', () => {
    abrir('/dashboard')

    expect(screen.getByRole('heading', { level: 1, name: /solta o extrato aqui/i })).toBeInTheDocument()
  })

  it('depois de ver o resumo, abre a visão geral com a sidebar', async () => {
    const menu = await verResumo()

    expect(menu.getByRole('link', { name: /visão geral/i })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { level: 1, name: /outubro de 2026/i })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Entrou' })).toBeInTheDocument()
    expect(screen.getByText('outubro.ofx')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Como funciona' })).not.toBeInTheDocument()
  })

  it('a sidebar leva a cada seção', async () => {
    const menu = await verResumo()
    // A seção que sai e a que entra se revezam na animação: o que foi achado pode ser trocado logo depois, então procura de novo.
    const aparece = (achar: () => HTMLElement) => vi.waitFor(() => expect(achar()).toBeInTheDocument(), { timeout: 5000 })

    fireEvent.click(menu.getByRole('link', { name: /transações/i }))
    await aparece(() => screen.getByRole('button', { name: /^Período:/ }))

    fireEvent.click(menu.getByRole('link', { name: /categorias/i }))
    await aparece(() => screen.getByRole('region', { name: 'Gastos por grupo' }))

    fireEvent.click(menu.getByRole('link', { name: /investimentos/i }))
    await aparece(() => screen.getByRole('heading', { level: 1, name: /investimentos/i }))

    expect(menu.queryByRole('link', { name: /relatório|cart(ão|ões)/i })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mais opções' }))
    fireEvent.click(screen.getByRole('link', { name: 'Relatório do mês' }))
    await aparece(() => screen.getByRole('button', { name: /baixar pdf/i }))
  }, 15000)

  it('na demonstração dá para trocar a categoria e ocultar, e o extrato vai de novo com os ajustes', async () => {
    const menu = await verResumo()
    fireEvent.click(menu.getByRole('link', { name: /transações/i }))
    const [linha] = await screen.findAllByRole('button', { name: /^detalhes de /i }, { timeout: 5000 })
    fireEvent.click(linha)
    fireEvent.click(screen.getByRole('button', { name: /^categoria de /i }))
    fireEvent.click(screen.getByRole('option', { name: 'Empréstimos' }))

    expect(await screen.findByText(/agora é Empréstimos/)).toBeInTheDocument()
    const corpo = vi.mocked(fetch).mock.calls.at(-1)![1]!.body as FormData
    expect(JSON.parse(String(corpo.get('ajustes')))).toEqual([expect.objectContaining({ categoria: 'Empréstimos' })])
    expect(screen.queryByRole('button', { name: /^apagar /i })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^ocultar /i }).length).toBeGreaterThan(0)
  })

  it('a política de privacidade tem página própria', () => {
    abrir('/privacidade')
    expect(screen.getByRole('heading', { level: 1, name: /política de privacidade/i })).toBeInTheDocument()
  })

  it('trocar o extrato esquece o resultado e volta para o envio', async () => {
    await verResumo()

    // Há um botão para celular e outro para computador; o CSS mostra um de cada vez, o jsdom vê os dois.
    fireEvent.click(screen.getAllByRole('button', { name: /trocar extrato/i })[0])

    expect(await screen.findByRole('heading', { level: 1, name: /solta o extrato aqui/i })).toBeInTheDocument()
  })
})
