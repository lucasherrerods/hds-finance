# Design Rules

Regras de design visual seguras para seguir sempre. Baseadas em "Visual design rules you can safely follow every time", de Anthony Hobday (https://anthonyhobday.com/sideprojects/saferules/).

As 28 regras vêm primeiro. Depois vêm como elas valem neste projeto, as exceções e o checklist.

Nenhuma regra é obrigatória: quebre qualquer uma quando houver um bom motivo. Sem um motivo, siga-as.

## Cor

1. **Não use preto puro nem branco puro.** Use quase-preto (ex.: `#111`–`#1a1a1a`) e quase-branco (ex.: `#fafafa`). O preto puro cria contraste agressivo e o branco puro é brilhante demais.
2. **Sature os neutros.** Adicione um leve tom da cor principal aos cinzas, brancos e pretos (saturação HSB abaixo de ~5%).
3. **Tons quentes OU frios, nunca os dois.** Se saturar os neutros, escolha uma única temperatura.
4. **Cores da paleta com brilho distinto.** Cada cor deve ter um valor de brilho diferente, para que não disputem atenção.
5. **Alto contraste para o que importa.** Botões e conteúdo principal com contraste alto. Elementos estruturais e sombras com o menor contraste possível.
6. **Brilho do container dentro de limites.** A diferença de brilho HSB entre o container e o fundo deve ser de até **12% no modo escuro** e até **7% no modo claro**.
7. **Elementos mais próximos são mais claros.** Vale tanto no tema claro quanto no escuro (elevação = mais claro).
8. **Ícones ao lado de texto com menos contraste.** Ícones pesam mais que o texto, então reduza a opacidade ou o contraste deles.

## Bordas, profundidade e sombras

9. **A borda contrasta com o container e com o fundo.** No escuro, a borda é mais clara que os dois. No claro, é mais escura que os dois.
10. **O blur da sombra é o dobro do deslocamento Y.** Ex.: `0 4px 8px`. Quanto mais "perto" do usuário estiver o elemento, menor a opacidade da sombra.
11. **Sem sombras em interfaces escuras.** Use diferença de brilho para criar elevação.
12. **Não misture técnicas de profundidade.** Escolha uma (ex.: sombras suaves) e use-a de forma consistente.
13. **Não coloque dois divisores rígidos lado a lado.** Mudança de fundo, borda de container e linha divisória são divisores rígidos. Use apenas um por vez.
14. **Cantos aninhados:** raio interno = raio externo − espaçamento entre eles. Ex.: externo 30px, gap 20px → interno 10px.

## Layout e espaçamento

15. **Seja deliberado em tudo.** Espaço em branco, alinhamento, tamanho, espaçamento, cor e sombra precisam ter um motivo que você consiga explicar.
16. **Alinhe tudo com alguma coisa.** Elementos desalinhados parecem não pertencer ao layout.
17. **O alinhamento óptico costuma vencer o matemático.** Ajuste no olho quando a forma parecer descentralizada (ex.: ícone de play).
18. **Medidas relacionadas matematicamente.** Use uma escala de espaçamento e tamanho (ex.: múltiplos de 4/8: 8, 16, 24, 32, 48, 64).
19. **Grid de 12 colunas** quando usar grid horizontal (divide em 1, 2, 3, 4 e 6).
20. **Meça o espaço entre pontos de alto contraste.** Meça a partir da borda visível (ex.: do fim do texto até o início do fundo escuro), não da caixa invisível.
21. **Padding externo ≥ padding interno.** Assim os elementos relacionados continuam agrupados.
22. **Ordene por peso visual.** Em uma linha ou coluna, o elemento mais pesado vem primeiro e fica na borda externa.
23. **Simples sobre complexo, ou complexo sobre simples.** Nunca complexo sobre complexo (ex.: texto detalhado sobre foto movimentada).

## Tipografia

24. **Texto do corpo com no mínimo 16px.**
25. **Linha com cerca de 70 caracteres.** 60–80 é aceitável (`max-width: ~65ch–70ch`).
26. **Texto grande com menos letter-spacing e line-height. Texto pequeno com mais.** Ex.: títulos com `line-height: 1.1` e `letter-spacing: -0.02em`. Corpo com `line-height: 1.5–1.6`.
27. **No máximo duas fontes.**

## Componentes

28. **Padding horizontal do botão = 2× o vertical.** Ex.: `padding: 12px 24px`.

---

## Como as regras valem aqui

| Assunto | Decisão | Onde fica |
|---|---|---|
| Cores (1, 2, 3) | Neutros frios, tingidos de azul, saturação HSB perto de 5%. A cor principal é azul (#1d4593 no claro, #5585e0 no escuro); verde e vermelho ficam para entrada, saída e as etiquetas de situação; barras, ritmo e mapa de calor usam a cor principal. Nunca uma cor solta no componente. | `src/shared/styles/tokens.css` |
| Gráficos (4) | Cinco cores com pelo menos 5 pontos de brilho HSB entre elas, em cada tema. | `--color-grafico-*` |
| Profundidade (6, 7, 10, 11, 12) | Uma técnica só: superfície mais clara que o fundo, sem borda e sem sombra, nos dois temas. Borda fica para botão, campo e o que abre por cima da tela (menu, lista, aviso, diálogo). | `bg-superficie` |
| Cartão (14, 21) | `rounded-2xl` com `p-6`. Blocos dentro dele usam `rounded-xl` ou menos e `p-4`. | `Cartao`, `CartaoDeNumero` |
| Espaço (18) | Escala de 4/8: `gap-2`, `gap-4`, `gap-6`, `gap-8`, `gap-12`. | classes do Tailwind |
| Botão (28) | `px-6 py-3` no principal, `px-4 py-2` no pequeno. Um só botão preenchido por tela. | |
| Ícone com texto (8) | `opacity-70` e menor que a linha (`size-4`). | |
| Texto (24, 25, 26) | Corpo de 16px, até 60ch. Título com `tracking` negativo, rótulo em caixa alta com `tracking-wider`. | |
| Fonte (27) | Só a Geist, hospedada no próprio site. | `@fontsource-variable/geist` |
| Dinheiro em destaque | Nos números grandes, os centavos são menores e mais claros. Em lista, tabela e frase, o valor vai inteiro e igual. | `Dinheiro` |
| Situação | Etiqueta com fundo suave da mesma cor e o texto dizendo tudo: "Paga", "Aberta", "Vence sexta", "Estourou". | `Etiqueta` |
| Peso visual (22) | Na linha: ícone e nome à esquerda, valor em negrito à direita. | listas e tabelas |
| Conteúdo que importa (5) | Nome de categoria e valor em dinheiro nunca são cortados: o nome quebra a linha. Só a descrição longa pode ter reticências, com o texto inteiro no `title`. | `PrincipaisCategorias`, `ListaNoCelular` |
| Diálogo | Um componente só, sobre o `dialog` nativo: uma folha presa na borda de baixo, com alça para arrastar, igual no celular e no computador (lá, centrada e com largura máxima). O que é quase uma tela (`alta`: assistente, investimentos, aporte e o objetivo) ocupa a largura toda. Duas exceções no computador: a transação abre no meio (`centro`) e a fatura num painel à direita (`lado`). | `Dialogo` |

As regras 1, 2, 4, 6, 7, 9 e 11 são conferidas por `src/shared/styles/tokens.test.ts`. O PDF usa as mesmas cores, em `CoresDoRelatorio.cs`.

## O topo azul

O número principal de cada tela mora no topo azul, de ponta a ponta, junto do cabeçalho do site, e o resto sobe numa folha de cantos redondos por cima. É igual no celular e no computador: muda só a disposição, com o que está empilhado indo para o lado. Um bloco azul solto no meio da página não se usa.

A classe `azul` troca os tokens, então o que está dentro usa as cores de sempre (`text-texto`, `text-entrada`) e clareia sozinho, nos dois temas. `faixa` leva até as bordas, `encosta` junta com a de cima e `faixa-final` faz a folha. Sem degradê. Painel que abre por cima da tela fica fora dele.

- **O número da Visão geral** é o que ainda dá para gastar, no mês corrente da conta; nos outros casos, o que saiu no mês. Entrou, Saiu e Sobrou vêm menores, cada um com uma faixa da sua cor à esquerda.
- **O gráfico do topo** muda de cor com o ritmo: verde abaixo do mês anterior, vermelho acima. A etiqueta no ponto de hoje diz a diferença por escrito.
- **A frase do mês** (`Destaque`) mora dentro do topo, embaixo do gráfico.

## Como exportar o extrato

Em `/testar`, `ComoExportar` mostra o caminho numa animação em loop, desenhada com os tokens: a pessoa escolhe o banco e vê os três passos. As telas são genéricas, sem imitar o app de nenhum banco. Tem botão de pausa, e com "reduzir movimento" fica parada, trocando só pelos passos.

## Menus

Cada item mora num lugar só. No celular, o "Mais" da barra tem as telas que não cabem nela, em blocos, e embaixo o extrato aberto com o botão de trocar ou incluir. O menu do topo ("..." ou a foto) é da pessoa e do aparelho: perfil, aparência (sol e lua lado a lado) e sair ou salvar na conta. O relatório entra nele só no computador, onde não há "Mais". No celular ele abre como folha, igual ao "Mais"; no computador, embaixo do botão.

Abas que não cabem no celular ganham um rótulo curto ("12 meses", "Tudo"), para dividirem a largura sem cortar.

## A marca

`Marca` é a logo com o cartão saindo de trás, no cabeçalho, na entrada, no rodapé e no ícone do aplicativo. Abaixo de 40px o cartão vira borrão: na aba do navegador e em espaços pequenos vai só a `Logo`. Os ícones de `web/public` saem de `web/scripts/gerar-icones.ps1`, com o mesmo desenho: quem muda um muda o outro.

## Assistente

Abre na folha alta (`Dialogo` com `alta`), como todos os investimentos e o planejador de aporte. No computador, "Analisar" e as perguntas frequentes ficam numa coluna ao lado da conversa; no celular, aparecem na tela vazia e depois viram uma fileira em cima do campo. Nada é enviado à IA ao abrir. Lista de valores vem num cartão embaixo do balão, nunca só no texto.

## Objetivos

O topo azul traz o total guardado e as abas; cada objetivo é um cartão com barra, porcentagem e uma frase que diz se chega no prazo. A cor da frase só reforça o que está escrito. Com investimento vinculado, o valor aparece como texto, não como campo, e o cartão não oferece "Guardar dinheiro". O cartão não lista os links: eles ficam na aba "Links" do modal, cada um num cartão com a foto do item (ou um ícone e "Pôr foto", quando o site não deixa ver), e abrem em outra aba do navegador. Apagar o objetivo é a lixeira vermelha.

## Investimentos e aporte

"Onde está o dinheiro" é uma lista compacta: a classe com porcentagem e total, e embaixo os ativos em duas colunas no computador, do maior para o menor, 2 por classe, para não passar da altura da rosca. A rosca tem uma fatia por ativo, em tons da cor da classe, com um respiro entre elas; o ponto ao lado do ativo repete o tom, e passar por uma linha ou fatia mostra aquele ativo no meio. "Ver todos" abre a folha alta, como o assistente: a rosca de um lado, todos os ativos do outro, com quanto custou e o lápis para corrigir, que só aparece com o mouse na linha ou no foco do teclado (`aparece-no-hover`; em tela de toque, sem hover, ele fica à vista). O rendimento vem sempre com sinal, reais e porcentagem (`Ganho`); quando a soma não cobre todos, a tela diz quantos. O código do ativo abre a página dele no Investidor10. Apagar a posição é só o ícone de lixeira, com nome para o leitor de tela.

"Planejar aporte" abre na folha alta, como o assistente. Cada ativo tem a compra à direita e os campos embaixo; o campo que a pessoa prendeu ganha a borda primária e um "Soltar" escrito. O único botão preenchido é "Guardar plano". A explicação da IA fica ao lado no computador e no fim no celular.

## Cartões

O topo azul traz a fatura mais recente e, embaixo, o gasto do mês contra o limite que a pessoa escolheu (sem limite, o convite para definir um). Na folha, uma lista com uma linha por banco e as cinco maiores categorias da fatura mais recente; tocar abre a fatura. Nada de cartão desenhado: ocupa espaço e repete o número do topo.

## Seletor e botão de apagar

Todo campo de escolha usa o `Seletor` de `shared`: o botão mostra o valor e a lista abre por cima, com a mesma cara em todo navegador. Setas, Enter, Esc e digitar o começo do nome funcionam. Apagar é sempre o `BotaoDeApagar`: lixeira e a palavra "Apagar", com o nome completo para o leitor de tela; onde a linha é apertada, a versão compacta.

## Carregando

Incluir arquivo cobre a tela com `Carregando` até o último arquivo do lote terminar.

O painel carrega com a própria tela em esqueleto (`PainelCarregando`): topo azul no lugar, a linha de gastos se desenhando e cartões vazios na folha. Os números entram sem trocar de tela, então as medidas dele acompanham as do topo. Onde não há painel atrás (ida para o Google, leitura do extrato), `Carregando` mostra a logo parada e um cartão que sai de trás dela, gira e volta. Nada de logo girando.

A `Abertura` é a intro do site: a mesma animação, uma vez por aba, em qualquer página. O cartão gira, vira o resumo do mês, vai para o centro e a página aparece. Dura 2,6 s, com a página carregando por baixo, e um toque ou uma tecla pula. Com "reduzir movimento", ela não toca.

## Grupos e cores

Cada grupo de gasto tem a mesma cor no gráfico e na lista ao lado: os cinco maiores usam `corDoLugar`, e do sexto em diante é um neutro ("Demais"), para nenhuma cor se repetir. Texto em cima da cor usa `textoSobreOLugar`. Na tela Categorias, a linha do grupo é a própria barra, com um fundo de 20% da cor dele. No orçamento, azul é dentro do limite, amarelo é atenção e vermelho é estourado, sempre com a situação escrita. Um meio arco (`Medidor`) soma os grupos com limite. Em Evolução, as barras empilhadas por mês usam as cores do período inteiro, as mesmas de "Para onde foi o dinheiro".

## No celular

Abaixo de 640px, o painel mostra o mesmo com menos peso:

- **Um destaque por tela:** o número principal vem grande, num topo azul liso, de ponta a ponta, e o resto sobe numa folha por cima (`faixa` e `faixa-final`). A Visão geral junta o ritmo do mês e os atalhos (`TopoDaVisaoGeral`).
- **Barra de baixo:** o botão do meio inclui ou troca o extrato, em todas as telas.
- **Listas:** ícone redondo, nome com um detalhe embaixo e valor à direita (`icone-da-lista`), direto no fundo quando der. Tabela larga vira lista.
- **Abas:** uma faixa só, dividindo a largura (`Abas`).
- **Título de cartão:** sem caixa alta, em 16px (`titulo-do-cartao`).
- **Escala:** tudo encolhe junto para 93,75%, texto e espaço, em porcentagem para respeitar o tamanho de letra do aparelho. Campo de formulário continua com 16px, porque abaixo disso o iPhone dá zoom na página.
- **Menos molduras:** cartão com `p-4`, evitando bloco com fundo dentro de cartão. Números que se comparam são linhas ou colunas de um cartão só (`GrupoDeNumeros`), não um cartão cada.
- **Sem repetir:** um número aparece uma vez por tela. O que já está no alto some dos blocos de baixo.
- **O dia a dia primeiro:** a lista de transações vem agrupada por dia. A Visão geral não repete a lista: mostra o ritmo e o mapa de gastos já abertos.

## Exceções, e por quê

- **15px** no corpo do painel no celular, pela escala de 93,75% acima.
- **14px** (`text-sm`) em rótulo, legenda, data e etiqueta: são apoio, e o corpo continua em 16px. **12px** só nos números do mapa de calor, que não cabem maiores.
- **Saturação até 7%** nos neutros perto do preto: nessa faixa, um único passo de cor já vale mais de 5%.
- **Laranja do Inter e roxo do Nubank** são quentes e frios ao mesmo tempo: identificam o banco e ficam iguais nos dois temas.
- **As quatro cores do "G" do Google** só no botão "Entrar com o Google": a marca pede o logo nas cores oficiais.
- **Mancha de luz no fundo** (`bg-brilho`) no topo das páginas: é decoração, atrás de tudo, e não indica profundidade.

---

## Checklist rápido

- [ ] Sem `#000` / `#fff` puros. Neutros levemente tingidos, com uma única temperatura
- [ ] Espaçamentos e tamanhos em uma escala (4/8)
- [ ] Corpo ≥ 16px, linhas com ~70ch, no máximo 2 fontes
- [ ] Botões com padding `y : x = 1 : 2`
- [ ] Uma única técnica de profundidade: brilho, sem borda nem sombra em cartão
- [ ] Nomes de categoria e valores aparecem inteiros no celular e no computador
- [ ] Container vs. fundo: Δ de brilho ≤ 7% (claro) / ≤ 12% (escuro)
- [ ] Raios aninhados: `interno = externo − gap`
- [ ] Nunca dois divisores rígidos juntos
- [ ] Ícones junto ao texto com contraste reduzido
- [ ] Tudo alinhado a alguma coisa, e cada decisão tem justificativa
