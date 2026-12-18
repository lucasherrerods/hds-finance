export type Modo = "demonstracao" | "conta";

export type Camada = "entrada" | "nucleo" | "porta" | "adaptador";

export type Peca = {
  nome: string;
  camada: Camada;
  descricao: string;
  /** Caminho no repositório, a partir da raiz. */
  caminho: string;
  modos: Modo[];
};

const AMBOS: Modo[] = ["demonstracao", "conta"];

/** O hexágono do projeto: quem entra, o centro, as portas e quem liga cada porta ao mundo. Só texto, sem dado de ninguém. */
export const pecas: Peca[] = [
  {
    nome: "Rotas da demonstração",
    camada: "entrada",
    descricao:
      "Recebem o arquivo, chamam o caso de uso e devolvem o resumo. Nada além de traduzir.",
    caminho: "api/src/HdsFinance.Api/Demonstracao",
    modos: ["demonstracao"],
  },
  {
    nome: "Rotas da conta",
    camada: "entrada",
    descricao:
      "As mesmas traduções para quem entrou com o Google, sempre filtradas pela conta da sessão.",
    caminho: "api/src/HdsFinance.Api/Admin",
    modos: ["conta"],
  },
  {
    nome: "CLI",
    camada: "entrada",
    descricao:
      "Importa extratos e gera o relatório pelo terminal, na conta do dono.",
    caminho: "api/src/HdsFinance.Cli",
    modos: ["conta"],
  },

  {
    nome: "Domínio",
    camada: "nucleo",
    descricao:
      "Transações, categorias, resumo do mês, projeção, retrospectiva e anomalias. Código puro: não conhece arquivo, banco, HTTP nem e-mail.",
    caminho: "api/src/HdsFinance.Domain",
    modos: AMBOS,
  },
  {
    nome: "Casos de uso",
    camada: "nucleo",
    descricao:
      "Resumir, importar, fechar o mês, gerar o relatório. Falam com o mundo só pelas portas, e os testes trocam cada porta por um fake.",
    caminho: "api/src/HdsFinance.Application",
    modos: AMBOS,
  },

  {
    nome: "ILeitorDeExtrato",
    camada: "porta",
    descricao:
      "Transforma um arquivo em transações. Um banco novo é só um leitor novo.",
    caminho: "api/src/HdsFinance.Application/Extratos",
    modos: AMBOS,
  },
  {
    nome: "IRepositorioDeTransacoes",
    camada: "porta",
    descricao:
      "Onde as transações ficam enquanto são somadas: só na memória da requisição, ou no banco da conta.",
    caminho: "api/src/HdsFinance.Application/Extratos",
    modos: AMBOS,
  },
  {
    nome: "IGeradorDeRelatorio",
    camada: "porta",
    descricao: "Monta o PDF do fechamento.",
    caminho: "api/src/HdsFinance.Application/Relatorios",
    modos: AMBOS,
  },
  {
    nome: "IEnvioDeEmail",
    camada: "porta",
    descricao: "Manda o fechamento do mês, só para a conta do dono.",
    caminho: "api/src/HdsFinance.Application/Relatorios",
    modos: ["conta"],
  },
  {
    nome: "IProvedorDeIdentidade",
    camada: "porta",
    descricao: "Confere quem entrou. Do Google ficam só nome, e-mail e foto.",
    caminho: "api/src/HdsFinance.Application/Acesso",
    modos: ["conta"],
  },

  {
    nome: "LeitorOfx e LeitorCsv",
    camada: "adaptador",
    descricao: "Leem o arquivo direto do stream, sem gravar nada em disco.",
    caminho: "api/src/HdsFinance.Infrastructure/Extratos",
    modos: AMBOS,
  },
  {
    nome: "RepositorioEmMemoria",
    camada: "adaptador",
    descricao: "Vive só durante a requisição da demonstração e some com ela.",
    caminho: "api/src/HdsFinance.Infrastructure/Repositorios",
    modos: ["demonstracao"],
  },
  {
    nome: "RepositorioPostgres",
    camada: "adaptador",
    descricao:
      "Guarda os dados de quem tem conta, e cada consulta é filtrada pela conta da sessão.",
    caminho: "api/src/HdsFinance.Infrastructure/Repositorios",
    modos: ["conta"],
  },
  {
    nome: "RelatorioQuestPdf",
    camada: "adaptador",
    descricao: "Desenha o PDF em memória e entrega os bytes.",
    caminho: "api/src/HdsFinance.Infrastructure/Relatorios",
    modos: AMBOS,
  },
  {
    nome: "NotificadorEmail",
    camada: "adaptador",
    descricao:
      "Usa um serviço de e-mail transacional, nunca a caixa pessoal de ninguém.",
    caminho: "api/src/HdsFinance.Infrastructure/Relatorios",
    modos: ["conta"],
  },
  {
    nome: "ProvedorGoogle",
    camada: "adaptador",
    descricao:
      "Troca o código do login pelo perfil, do lado do servidor, e descarta o token.",
    caminho: "api/src/HdsFinance.Infrastructure/Acesso",
    modos: ["conta"],
  },
];

export const camadas: { camada: Camada; titulo: string; texto: string }[] = [
  {
    camada: "entrada",
    titulo: "Quem chama",
    texto: "Só traduz a entrada e a saída.",
  },
  {
    camada: "nucleo",
    titulo: "O centro",
    texto: "As regras, sem nenhuma tecnologia.",
  },
  {
    camada: "porta",
    titulo: "Portas",
    texto: "O que o centro precisa do mundo.",
  },
  {
    camada: "adaptador",
    titulo: "Adaptadores",
    texto: "Quem atende cada porta.",
  },
];

export const pecasDoModo = (modo: Modo) =>
  pecas.filter((p) => p.modos.includes(modo));
