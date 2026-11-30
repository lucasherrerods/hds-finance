/** Uma lista só para o modal e para a página, para as duas nunca se contradizerem. */
export const pontos = [
  {
    titulo: 'O que acontece com o seu extrato',
    texto: 'Ele vai por conexão criptografada até o servidor, é lido na memória, vira resumo e é descartado assim que a resposta sai. Não passa por banco de dados, arquivo temporário nem cache.',
  },
  {
    titulo: 'O que fica no seu navegador',
    texto: 'O resumo e as suas mudanças ficam só na memória da aba e somem ao recarregar ou fechar. O último arquivo enviado fica guardado só neste navegador por 7 dias, para você importar de novo sem procurar: ele nunca volta ao servidor e sai na hora pelo botão "Esquecer". Fora isso, só a sua escolha de tema claro ou escuro.',
  },
  {
    titulo: 'Cookies e rastreamento',
    texto: 'Quem testa não recebe nenhum cookie. Não há anúncios, ferramentas de análise nem fontes carregadas de outros sites.',
  },
  {
    titulo: 'O que nunca pedimos',
    texto: 'Senha do banco, CPF, e-mail ou cadastro. O site não se conecta à sua conta: ele só lê o arquivo que você escolheu.',
  },
]
