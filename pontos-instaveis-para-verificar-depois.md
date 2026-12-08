# Pontos instáveis para verificar depois

## Teste da entrada do admin estoura o tempo às vezes
- **Onde:** `web/src/app/App.test.tsx`, "a entrada pede o código e, confirmado, abre o histórico".
- **O que se viu:** estourou 5000 ms uma vez na suíte inteira. Sozinho passa em cerca de 0,6 s, e a suíte passou nas duas repetições.
- **Também:** em 08/12/2026, "logado, abre com o histórico guardado e o botão de incluir extrato" falhou numa rodada da suíte inteira e passou sozinho.
- **Suspeita:** máquina carregada (logo depois dos testes da api) no primeiro carregamento dos gráficos; a espera do `findByRole` (5 s) é igual ao limite do teste, sem folga.
- **Próximo passo:** se voltar a acontecer, aumentar o `testTimeout` do Vitest ou carregar os gráficos antes dos testes.

## Navegação da sidebar para Investimentos falha às vezes
- **Onde:** `web/src/app/App.test.tsx`, "a sidebar leva a cada seção".
- **O que se viu:** numa rodada da suíte inteira, o título "Investimentos" não apareceu. O arquivo sozinho passou três vezes, com e sem as mudanças da lista de transações. Em 07/12/2026 falhou em três rodadas seguidas da suíte inteira, também na `main` sem mudanças; sozinho continua passando.
- **Suspeita:** a mesma do teste da entrada do admin: máquina carregada e o `findByRole` sem folga para a seção carregar.
- **Próximo passo:** tratar junto com o `testTimeout` do item acima.

## Intervalo no calendário das transações falha às vezes
- **Onde:** `web/src/modules/dashboard/TransacoesPorMes.test.tsx`, "no calendário, dois cliques fazem o intervalo".
- **O que se viu:** em 08/12/2026 falhou numa rodada da suíte inteira e passou na anterior; o arquivo sozinho passa, com e sem as mudanças do painel no celular.
- **Suspeita:** a mesma dos itens acima: máquina carregada e espera sem folga.
- **Próximo passo:** tratar junto com o `testTimeout` do primeiro item.
