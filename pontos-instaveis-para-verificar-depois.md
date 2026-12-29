# Pontos instáveis para verificar depois

## Teste do painel da conta estoura o tempo às vezes
- **Onde:** `web/src/app/App.test.tsx`, "logado, abre com o histórico guardado e o botão de incluir extrato". (O teste da entrada por código, que também estourava, saiu com o login pelo Google.)
- **O que se viu:** em 08/12/2026, "logado, abre com o histórico guardado e o botão de incluir extrato" falhou numa rodada da suíte inteira e passou sozinho.
- **Suspeita:** máquina carregada (logo depois dos testes da api) no primeiro carregamento dos gráficos; a espera do `findByRole` (5 s) é igual ao limite do teste, sem folga.
- **Próximo passo:** se voltar a acontecer, aumentar o `testTimeout` do Vitest ou carregar os gráficos antes dos testes.

## Navegação da sidebar para Investimentos falha às vezes
- **Onde:** `web/src/app/App.test.tsx`, "a sidebar leva a cada seção".
- **O que se viu:** numa rodada da suíte inteira, o título "Investimentos" não apareceu. O arquivo sozinho passou três vezes, com e sem as mudanças da lista de transações. Em 07/12/2026 falhou em três rodadas seguidas da suíte inteira, também na `main` sem mudanças; sozinho continua passando.
- **Também:** em 09/12/2026, falhou na etapa "Categorias" ("Gastos por grupo" não apareceu) numa rodada da suíte inteira; o arquivo sozinho passou, com e sem as mudanças do login pelo Google.
- **Também:** em 09/12/2026, na suíte inteira, falharam junto "trocar a categoria vale só para a transação" e "sair, no menu da conta"; o `App.test.tsx` sozinho passou inteiro (35 de 35), com as mudanças do perfil e do widget.
- **Também:** em 10/12/2026, falhou em três de três rodadas da suíte inteira na `main` sem mudanças, numa delas junto com "trocar a categoria vale só para a transação". Com a leitura dos prints, uma rodada também falhou em "Salvar na minha conta" e outra em "sair, no menu da conta"; o arquivo sozinho passa (35 de 35).
- **Também:** em 14/12/2026, falhou "a demonstração oferece salvar na conta" rodando dashboard, admin e app juntos, e na suíte inteira falharam "a sidebar leva a cada seção", "trocar a categoria vale só para a transação" e o perfil, com as mudanças da divisão das saídas; o arquivo sozinho passou (35 de 35).
- **Também:** em 16/12/2026, o `App.test.tsx` falhou também sozinho: "a sidebar leva a cada seção" em 1 de 5 rodadas, com e sem o chat do assistente, e o perfil ("Ver perfil" não apareceu no menu) uma vez, com o chat, sem repetir em outras 5.
- **Também:** em 18/12/2026, na suíte inteira, falhou em duas de duas rodadas com a retrospectiva, as anomalias e o simulador, e na `main` sem mudanças falhou junto com o perfil e "a demonstração oferece salvar na conta"; o arquivo sozinho passou (35 de 35) duas vezes.
- **Também:** em 22/12/2026, na suíte inteira, falharam "trocar a categoria vale só para a transação", "sair, no menu da conta" e "a sidebar leva a cada seção", com os leitores de outros bancos; sozinho, falhou uma vez no perfil ("Ver perfil" não apareceu) e passou inteiro (35 de 35) nas duas rodadas seguintes.
- **Também:** em 29/12/2026, na suíte inteira, com a posição da B3, falharam o perfil ("Ver perfil" não apareceu) e, em `SugestoesDeCategoria.test.tsx`, "antes de chamar a IA, mostra os meses com gasto sem categoria" (`buscarPreferenciasDaIa` sem resposta simulada); os dois arquivos juntos passaram logo depois (45 de 45).
- **Também:** em 29/12/2026, com o rendimento dos investimentos, falharam uma vez "a demonstração oferece salvar na conta" (`App.test.tsx`, suíte inteira) e "sugere o valor, diz de onde veio" (`contribution.test.tsx`, chamada simulada sem resposta); os dois passaram ao repetir.
- **Suspeita:** a mesma do teste do painel da conta: máquina carregada e o `findByRole` sem folga para a seção carregar.
- **Próximo passo:** tratar junto com o `testTimeout` do item acima.

## Intervalo no calendário das transações falha às vezes
- **Onde:** `web/src/modules/dashboard/TransacoesPorMes.test.tsx`, "no calendário, dois cliques fazem o intervalo".
- **O que se viu:** em 08/12/2026 falhou numa rodada da suíte inteira e passou na anterior; o arquivo sozinho passa, com e sem as mudanças do painel no celular.
- **Suspeita:** a mesma dos itens acima: máquina carregada e espera sem folga.
- **Próximo passo:** tratar junto com o `testTimeout` do primeiro item.

## Aviso de chave repetida "Outros" no console
- **Onde:** painel da demonstração com os dados fictícios, ao passar por Categorias, Evolução e Retrospectiva.
- **O que se viu:** em 23/12/2026, o React avisou "Encountered two children with the same key" para "Outros", várias vezes.
- **Suspeita:** `Rosca` ou `Distribuicao` junta as fatias pequenas em "Outros" quando já existe um grupo com esse nome.
- **Próximo passo:** dar outra chave à fatia que junta as demais.
