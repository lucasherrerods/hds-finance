import {
  CreditCard,
  ChevronDown,
  ChevronRight,
  Ellipsis,
  FileDown,
  LogIn,
  LogOut,
  FileText,
  LayoutDashboard,
  Menu,
  PiggyBank,
  ReceiptText,
  RotateCcw,
  Palette,
  ShieldCheck,
  Tags,
  Target,
  TrendingUp,
  Upload,
  Plus,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";
import {
  AssistenteDoMes,
  definirRecorrente,
  AdicionarExtrato,
  apagarMes,
  apagarTransacao,
  buscarHistorico,
  buscarSugestoesAoImportar,
  corrigirCategoria,
  esquecerAnalises,
  mudarCategoria,
  ocultarTransacao,
  adicionarExtrato,
  apagarConta,
  baixarMeusDados,
  buscarConta,
  desativarNotificacoes,
  enderecoDeEntrar,
  sair,
  salvarDaDemonstracao,
  SugestoesDeCategoria,
  type Conta,
  type Historico,
} from "../../modules/admin";
import {
  periodoDosMeses,
  type EdicaoDoHistorico,
} from "../../modules/dashboard";
import {
  comAjuste,
  enviarExtrato,
  esquecerArquivos,
  iguaisA,
  lerArquivosSalvos,
  salvarArquivos,
  type Ajuste,
  type TransacaoCategorizada,
} from "../../modules/import";
import {
  BotaoDeOcultarValores,
  SeletorDeTema,
  MarcaDoRodape,
  Dialogo,
  folhaNoCelular,
  formatarMesCurto,
  Marca,
  useTelaPequena,
} from "../../shared";
import { useResultado } from "../contextoDoResultado";
import { AvisoFlutuante, type Aviso } from "./AvisoFlutuante";
import { PainelCarregando } from "./PainelCarregando";
import { Avatar } from "./partes";
import {
  ContextoDoDashboard,
  type ContaNoPainel,
  type DadosDoDashboard,
} from "./contextoDoDashboard";

const secoes: { caminho: string; rotulo: string; icone: LucideIcon }[] = [
  { caminho: "", rotulo: "Visão geral", icone: LayoutDashboard },
  { caminho: "/evolucao", rotulo: "Evolução", icone: TrendingUp },
  { caminho: "/transacoes", rotulo: "Transações", icone: ReceiptText },
  { caminho: "/categorias", rotulo: "Categorias", icone: Tags },
  { caminho: "/investimentos", rotulo: "Investimentos", icone: PiggyBank },
];

// A demonstração não lê fatura nem guarda objetivos.
const secoesDoAdmin = [
  ...secoes,
  { caminho: "/cartao", rotulo: "Cartões", icone: CreditCard },
  { caminho: "/objetivos", rotulo: "Objetivos", icone: Target },
];

const SUAVE = [0.22, 1, 0.36, 1] as const;
const acaoDoTopo =
  "h-10 rounded-full bg-acao-no-topo px-4 font-semibold text-topo transition-transform hover:-translate-y-0.5";
const botaoDoMeio =
  "grid size-13 place-items-center rounded-full bg-primaria text-primaria-texto [&_svg]:size-6";
const iconeDoTopo =
  "grid size-10 place-items-center rounded-full text-texto-suave transition-colors hover:bg-superficie hover:text-texto";

/** A demonstração mora em /dashboard; a conta, em /painel. As seções são as mesmas. */
export function LayoutDoDashboard({
  modo,
}: {
  modo: "demonstracao" | "admin";
}) {
  return modo === "admin" ? <DashboardDoAdmin /> : <DashboardDaDemonstracao />;
}

/** Demonstração: o resumo vive só na memória da aba. O arquivo também fica no IndexedDB por 7 dias (ver arquivosSalvos). */
function DashboardDaDemonstracao() {
  const { resultado, definir, esquecer } = useResultado();
  const navegar = useNavigate();
  const [aviso, setAviso] = useState<Aviso | null>(null);
  // Clicar rápido em duas transações não pode perder a primeira mudança nem mostrar a resposta atrasada.
  const ajustesAtuais = useRef<Ajuste[]>(resultado?.ajustes ?? []);
  const confirmados = useRef<Ajuste[]>(resultado?.ajustes ?? []);
  const pedido = useRef(0);
  if (!resultado) return <Navigate to="/testar" replace />;

  const { resumo, arquivos, ajustes } = resultado;

  async function ajustar(
    transacoes: TransacaoCategorizada[],
    mudanca: Omit<Ajuste, "chave">,
    depois: Aviso,
  ) {
    const novos = comAjuste(
      ajustesAtuais.current,
      transacoes.map((t) => t.chave ?? ""),
      mudanca,
    );
    ajustesAtuais.current = novos;
    const meu = ++pedido.current;
    setAviso({ texto: "Refazendo as contas…" });
    const resposta = await enviarExtrato(arquivos, novos);
    if (meu !== pedido.current) return;
    if (!resposta.ok) {
      ajustesAtuais.current = confirmados.current;
      return setAviso({ texto: resposta.mensagem });
    }
    confirmados.current = novos;
    definir({ resumo: resposta.resumo, arquivos, ajustes: novos });
    setAviso(depois);
  }

  function aoMudar(transacao: TransacaoCategorizada, categoria: string) {
    const iguais = iguaisA(transacao, resumo.transacoes);
    void ajustar(
      [transacao],
      { categoria },
      {
        texto: `"${transacao.descricao}" agora é ${categoria}.`,
        pergunta:
          iguais.length > 1
            ? {
                titulo: "Aplicar às iguais?",
                texto: `Há ${iguais.length} transações iguais a "${transacao.descricao}". Quer que todas virem ${categoria}?`,
                confirmar: `Aplicar às ${iguais.length} iguais`,
                aoConfirmar: () =>
                  void ajustar(
                    iguais,
                    { categoria },
                    {
                      texto: `"${transacao.descricao}" agora é ${categoria} em todas.`,
                    },
                  ),
              }
            : undefined,
      },
    );
  }

  function aoOcultar(transacao: TransacaoCategorizada, oculta: boolean) {
    void ajustar(
      [transacao],
      { oculta },
      {
        texto: oculta
          ? `"${transacao.descricao}" não entra mais nas somas.`
          : `"${transacao.descricao}" voltou para as somas.`,
        acao: oculta
          ? { rotulo: "Desfazer", aoClicar: () => aoOcultar(transacao, false) }
          : undefined,
      },
    );
  }

  function trocarExtrato() {
    esquecer();
    navegar("/testar");
  }

  async function esquecerDoNavegador() {
    await esquecerArquivos();
    setAviso({
      texto:
        "O arquivo saiu deste navegador. O resumo continua aberto até você fechar a aba.",
    });
  }

  // O login sai da página: o arquivo espera neste navegador e vai para a conta na volta, porque a pessoa pediu.
  async function salvarNaConta() {
    await salvarArquivos(arquivos);
    window.location.assign(enderecoDeEntrar("salvar"));
  }

  const botaoDeSalvar = (className: string) => (
    <button
      type="button"
      onClick={() => void salvarNaConta()}
      className={className}
    >
      <LogIn aria-hidden className="size-5" />
      <span>Salvar na minha conta</span>
    </button>
  );

  return (
    <Moldura
      base="/dashboard"
      dados={{ ...resumo, quantidade: resumo.transacoesNovas }}
      arquivos={arquivos}
      ajustes={ajustes}
      edicao={{
        categorias: resumo.categorias ?? [],
        grupos: resumo.grupos,
        aoMudar,
        aoOcultar,
      }}
      aviso={aviso}
      fecharAviso={() => setAviso(null)}
      origem={{ icone: FileText, nome: arquivos.map((a) => a.name).join(", ") }}
      acao={
        <button
          type="button"
          onClick={trocarExtrato}
          className={`flex items-center gap-2 ${acaoDoTopo}`}
        >
          <Upload aria-hidden className="size-4" />
          <span className="sr-only sm:not-sr-only">Trocar extrato</span>
        </button>
      }
      acaoDoMeio={
        <button
          type="button"
          aria-label="Trocar extrato"
          onClick={trocarExtrato}
          className={botaoDoMeio}
        >
          <Plus aria-hidden />
        </button>
      }
      acaoDaBarra={
        <button
          type="button"
          onClick={trocarExtrato}
          className={acaoDoExtrato}
        >
          <Upload aria-hidden className="size-4" />
          Trocar extrato
        </button>
      }
      sair={botaoDeSalvar(itemDoMenuDoTopo)}
      avisoDoRodape={
        <>
          O servidor não guarda nada. O arquivo fica só neste navegador por 7
          dias. Para guardar o histórico, entre e salve na sua conta.{" "}
          <button
            type="button"
            onClick={() => void esquecerDoNavegador()}
            className="font-medium text-primaria underline underline-offset-4"
          >
            Esquecer arquivo
          </button>
        </>
      }
    />
  );
}

type Estado =
  | { tipo: "carregando" }
  | { tipo: "sem-sessao" }
  | { tipo: "erro"; mensagem: string }
  | { tipo: "pronto"; historico: Historico; conta: Conta };

/** A conta: o histórico vem do Postgres, só o dela, e cada extrato incluído soma ao que já existe. Sem sessão, volta para a entrada. */
function DashboardDoAdmin() {
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [aviso, setAviso] = useState<Aviso | null>(null);
  // Cada mudança no histórico muda a versão, e o efeito busca o histórico de novo.
  const [versao, setVersao] = useState(0);
  const [revisao, setRevisao] = useState<"sugestoes" | "meses" | null>(null);
  const navegar = useNavigate();
  const [parametros] = useSearchParams();
  const salvarAoEntrar = useRef(parametros.has("salvar"));

  useEffect(() => {
    let ativo = true;
    buscarConta().then(async (conta) => {
      if (!ativo) return;
      if (!conta) return setEstado({ tipo: "sem-sessao" });
      // Voltou do login pelo "Salvar na minha conta" da demonstração: uma vez só, antes de ler o histórico.
      if (salvarAoEntrar.current) {
        salvarAoEntrar.current = false;
        navegar("/painel", { replace: true });
        const mensagem = await salvarDaDemonstracao({
          ler: lerArquivosSalvos,
          enviar: adicionarExtrato,
          esquecer: esquecerArquivos,
        });
        if (!ativo) return;
        setAviso({ texto: mensagem });
      }
      const resultado = await buscarHistorico();
      if (!ativo) return;
      setEstado(
        resultado.ok
          ? { tipo: "pronto", historico: resultado.historico, conta }
          : { tipo: "erro", mensagem: resultado.mensagem },
      );
    });
    return () => {
      ativo = false;
    };
  }, [versao, navegar]);

  const mostrar = (texto: string) => setAviso({ texto });

  function mudou(mensagem: string, extra?: Omit<Aviso, "texto">) {
    setAviso({ texto: mensagem, ...extra });
    esquecerAnalises();
    setVersao((v) => v + 1);
  }

  /** O extrato já entrou: a contagem do que ficou sem categoria chega depois, no mesmo aviso. */
  async function aoImportar(mensagem: string) {
    mudou(mensagem);
    const sugestoes = await buscarSugestoesAoImportar();
    if (!sugestoes?.lugares) return;
    const { lugares, comSugestao, ligado } = sugestoes;
    const contagem = `${lugares} ${lugares === 1 ? "lugar ficou" : "lugares ficaram"} sem categoria${comSugestao ? `, ${comSugestao} com sugestão da IA` : ""}.`;
    const completo: Aviso = {
      texto: `${mensagem} ${contagem}`,
      acao: {
        rotulo: "Revisar categorias",
        aoClicar: () => setRevisao(ligado ? "sugestoes" : "meses"),
      },
    };
    // Se a pessoa já fez outra coisa, o aviso dela fica.
    setAviso((atual) => (atual && atual.texto !== mensagem ? atual : completo));
  }

  async function aoMudarCategoria(
    transacao: TransacaoCategorizada,
    categoria: string,
  ) {
    const resultado = await mudarCategoria(transacao.chave ?? "", categoria);
    if (!resultado.ok) return mostrar(resultado.mensagem);
    const podeAplicar = transacao.valor < 0 || transacao.noCartao;
    mudou(
      `"${transacao.descricao}" agora é ${categoria}.`,
      podeAplicar
        ? {
            pergunta: {
              titulo: "Aplicar às iguais?",
              texto: `Quer que todas as transações "${transacao.descricao}" virem ${categoria}, aqui e nas próximas importações?`,
              confirmar: "Aplicar a todas as iguais",
              aoConfirmar: () => void aplicarAsIguais(transacao, categoria),
            },
          }
        : undefined,
    );
  }

  async function aplicarAsIguais(
    transacao: TransacaoCategorizada,
    categoria: string,
  ) {
    const resultado = await corrigirCategoria(transacao.descricao, categoria);
    if (!resultado.ok) return mostrar(resultado.mensagem);
    // Sem a escolha própria, ela segue a regra da descrição como as outras.
    await mudarCategoria(transacao.chave ?? "", null);
    mudou(
      `"${transacao.descricao}" agora é ${categoria} em todas, aqui e nas próximas importações.`,
    );
  }

  async function aoOcultar(transacao: TransacaoCategorizada, oculta: boolean) {
    const resultado = await ocultarTransacao(transacao.chave ?? "", oculta);
    if (!resultado.ok) return mostrar(resultado.mensagem);
    mudou(
      oculta
        ? `"${transacao.descricao}" não entra mais nas somas.`
        : `"${transacao.descricao}" voltou para as somas.`,
      oculta
        ? {
            acao: {
              rotulo: "Desfazer",
              aoClicar: () => void aoOcultar(transacao, false),
            },
          }
        : undefined,
    );
  }

  async function aoApagar(transacao: {
    data: string;
    valor: number;
    descricao: string;
  }) {
    if (!window.confirm(`Apagar "${transacao.descricao}" do histórico?`))
      return;
    const resultado = await apagarTransacao(transacao);
    if (resultado.ok) mudou(`"${transacao.descricao}" saiu do histórico.`);
    else mostrar(resultado.mensagem);
  }

  async function aoMarcarRecorrente(transacao: TransacaoCategorizada) {
    const resultado = await definirRecorrente({
      descricao: transacao.descricao,
      valor: -transacao.valor,
      dia: Number(transacao.data.slice(8, 10)),
    });
    if (resultado.ok) mudou(`"${transacao.descricao}" entrou nos recorrentes.`);
    else mostrar(resultado.mensagem);
  }

  async function aoApagarMes(mes: { ano: number; mes: number }) {
    const nome = formatarMesCurto(mes.ano, mes.mes);
    if (
      !window.confirm(
        `Apagar todas as transações de ${nome}? Não dá para desfazer.`,
      )
    )
      return;
    const resultado = await apagarMes(mes);
    if (resultado.ok)
      mudou(`${nome} saiu do histórico (${resultado.apagadas} transações).`);
    else mostrar(resultado.mensagem);
  }

  async function sairDaConta() {
    // Antes de sair: sem sessão, o servidor não aceitaria mais esquecer este aparelho.
    await desativarNotificacoes();
    await sair();
    navegar("/entrar", { replace: true });
  }

  async function baixarDados() {
    const resultado = await baixarMeusDados();
    if (!resultado.ok) return mostrar(resultado.mensagem);
    const endereco = URL.createObjectURL(resultado.arquivo);
    const link = document.createElement("a");
    link.href = endereco;
    link.download = "meus-dados-hds-finance.json";
    link.click();
    URL.revokeObjectURL(endereco);
  }

  async function apagarATodaAConta() {
    if (
      !window.confirm(
        "Apagar a sua conta e todo o histórico guardado? Não dá para desfazer.",
      )
    )
      return;
    const resultado = await apagarConta();
    if (!resultado.ok) return mostrar(resultado.mensagem);
    await desativarNotificacoes();
    navegar("/entrar", { replace: true });
  }

  if (estado.tipo === "sem-sessao") return <Navigate to="/entrar" replace />;
  if (estado.tipo === "carregando")
    return <PainelCarregando rotulo="Lendo o histórico…" />;
  if (estado.tipo === "erro") {
    return (
      <TelaCheia>
        <span role="alert">{estado.mensagem}</span>
        <button
          type="button"
          onClick={() => {
            setEstado({ tipo: "carregando" });
            setVersao((v) => v + 1);
          }}
          className="flex items-center gap-2 rounded-full bg-primaria px-6 py-3 font-semibold text-primaria-texto"
        >
          <RotateCcw aria-hidden className="size-4" />
          Tentar de novo
        </button>
      </TelaCheia>
    );
  }

  const { historico, conta } = estado;
  const botaoDeIncluir = (
    rotulo?: string,
    className = acaoDoTopo,
    icone?: LucideIcon,
  ) => (
    <AdicionarExtrato
      aoImportar={(mensagem) => void aoImportar(mensagem)}
      rotulo={rotulo}
      className={className}
      icone={icone}
    />
  );

  if (historico.meses.length === 0) {
    return (
      <TelaCheia>
        <h1 className="text-4xl font-bold tracking-[-0.03em] text-texto">
          Nenhum extrato ainda
        </h1>
        <span>O histórico fica guardado só para você, na sua conta.</span>
        {botaoDeIncluir(
          "Incluir o primeiro extrato",
          "rounded-full bg-primaria px-6 py-3 font-semibold text-primaria-texto",
        )}
        {aviso && <span role="status">{aviso.texto}</span>}
      </TelaCheia>
    );
  }

  return (
    <>
    {revisao && (
      <SugestoesDeCategoria
        direto={revisao === "sugestoes"}
        categorias={historico.categorias}
        grupos={historico.grupos}
        aoAceitar={(mensagem) => mudou(mensagem)}
        aoFechar={() => setRevisao(null)}
      />
    )}
    <Moldura
      base="/painel"
      avisar={mostrar}
      dados={{ ...historico, quantidade: historico.transacoes.length }}
      arquivos={null}
      aoHistoricoMudar={mudou}
      envioPorEmail={conta.dono}
      edicao={{
        categorias: historico.categorias,
        grupos: historico.grupos,
        aoMudar: (transacao, categoria) =>
          void aoMudarCategoria(transacao, categoria),
        aoOcultar: (transacao, oculta) => void aoOcultar(transacao, oculta),
        aoApagar: (transacao) => void aoApagar(transacao),
        aoApagarMes: (mes) => void aoApagarMes(mes),
        aoMarcarRecorrente: (transacao) => void aoMarcarRecorrente(transacao),
      }}
      assistente={
        historico.meses.length > 0 ? (
          <AssistenteDoMes mes={historico.meses.at(-1)!} />
        ) : undefined
      }
      acao={botaoDeIncluir()}
      acaoDoMeio={botaoDeIncluir(undefined, botaoDoMeio, Plus)}
      acaoDaBarra={botaoDeIncluir("Incluir extrato", acaoDoExtrato)}
      conta={{
        ...conta,
        baixarDados: () => void baixarDados(),
        apagarConta: () => void apagarATodaAConta(),
      }}
      sair={
        <>
          <button
            type="button"
            onClick={() => void sairDaConta()}
            className={itemDoMenuDoTopo}
          >
            <LogOut aria-hidden className="size-5" />
            Sair
          </button>
        </>
      }
      aviso={aviso}
      fecharAviso={() => setAviso(null)}
    />
    </>
  );
}

const itemDoMenuDoTopo =
  "flex min-h-14 w-full items-center gap-3 text-left text-texto transition-colors hover:text-primaria";

function TelaCheia({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center text-lg text-texto-suave">
      {children}
    </div>
  );
}

type MolduraProps = {
  base: "/dashboard" | "/painel";
  dados: DadosDoDashboard;
  arquivos: File[] | null;
  ajustes?: Ajuste[];
  edicao?: EdicaoDoHistorico;
  aoHistoricoMudar?: (mensagem: string) => void;
  avisar?: (mensagem: string) => void;
  envioPorEmail?: boolean;
  /** Só na demonstração: os arquivos de onde vieram os números. */
  origem?: { icone: LucideIcon; nome: string };
  acao: ReactNode;
  /** O mesmo que `acao`, no formato do menu "Mais" do celular. */
  acaoDaBarra: ReactNode;
  /** A mesma ação no botão do meio da barra do celular. */
  acaoDoMeio: ReactNode;
  sair?: ReactNode;
  /** Só na conta: a foto vira o botão do menu, que leva ao perfil. */
  conta?: ContaNoPainel;
  /** Só na área admin: o ícone que abre a análise e as perguntas. */
  assistente?: ReactNode;
  /** O recado de cada modo em cima da assinatura; a conta não tem. */
  avisoDoRodape?: ReactNode;
  aviso?: Aviso | null;
  fecharAviso?: () => void;
};

type MenuDoTopoProps = {
  sair?: ReactNode;
  pessoa?: ContaNoPainel;
  base: string;
};

/**
 * O que é da pessoa e do aparelho: perfil, tema e sair (ou salvar na conta). O relatório entra só no computador,
 * porque no celular ele já está no "Mais".
 * Na conta, o botão é a foto da pessoa. No celular abre como folha, igual ao "Mais"; no computador, embaixo do botão. Fecha com Esc, clique fora ou ao escolher um item.
 */
function MenuDoTopo({ sair, pessoa, base }: MenuDoTopoProps) {
  const [aberto, setAberto] = useState(false);
  const telaPequena = useTelaPequena();
  const caixa = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => setAberto(false), [pathname]);

  useEffect(() => {
    if (!aberto || telaPequena) return;
    const fora = (e: MouseEvent) =>
      !caixa.current?.contains(e.target as Node) && setAberto(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto, telaPequena]);

  const titulo = pessoa ? "Sua conta" : "Mais opções";
  const conteudo = (
    <div className="flex flex-col gap-3">
      {pessoa && (
        <div className="flex flex-col gap-4 rounded-2xl bg-fundo p-4">
          <div className="flex items-center gap-3">
            <Avatar pessoa={pessoa} tamanho="size-12 shrink-0 text-lg" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-semibold text-texto">
                {pessoa.nome}
              </span>
              <span className="truncate text-sm text-texto-suave">
                {pessoa.email}
              </span>
            </span>
          </div>
          <Link
            to={`${base}/perfil`}
            onClick={() => setAberto(false)}
            className="flex min-h-11 items-center justify-center rounded-full border border-borda text-sm font-medium text-texto transition-colors hover:border-primaria"
          >
            Ver perfil
          </Link>
        </div>
      )}
      <div className="flex flex-col divide-y divide-borda rounded-2xl bg-fundo px-4">
        <NavLink
          to={`${base}/relatorio`}
          className={({ isActive }) =>
            `${itemDoMenuDoTopo} max-sm:hidden ${isActive ? "text-primaria" : ""}`
          }
        >
          <FileDown aria-hidden className="size-5 opacity-70" />
          Relatório do mês
          <ChevronRight aria-hidden className="ml-auto size-4 opacity-50" />
        </NavLink>
        <div className="flex min-h-14 items-center gap-3 text-texto">
          <Palette aria-hidden className="size-5 opacity-70" />
          <span className="mr-auto">Aparência</span>
          <SeletorDeTema />
        </div>
        {sair}
      </div>
    </div>
  );

  return (
    <div ref={caixa} className="relative">
      {pessoa ? (
        <button
          type="button"
          aria-label="Sua conta"
          aria-expanded={aberto}
          title={pessoa.nome}
          onClick={() => setAberto((a) => !a)}
          className={`flex cursor-pointer items-center gap-1 rounded-full p-0.5 sm:pr-2 transition-colors hover:bg-superficie ${aberto ? "bg-superficie" : ""}`}
        >
          <Avatar pessoa={pessoa} tamanho="size-8" />
          <ChevronDown
            aria-hidden
            className={`hidden size-4 text-texto-suave transition-transform sm:block ${aberto ? "rotate-180" : ""}`}
          />
        </button>
      ) : (
        <button
          type="button"
          aria-label="Mais opções"
          aria-expanded={aberto}
          title="Mais opções"
          onClick={() => setAberto((a) => !a)}
          className={`${iconeDoTopo} ${aberto ? "bg-superficie text-texto" : ""}`}
        >
          <Ellipsis aria-hidden className="size-5" />
        </button>
      )}
      <AnimatePresence>
        {aberto && !telaPequena && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 z-30 mt-3 w-80 origin-top-right rounded-3xl border border-borda bg-superficie p-4"
          >
            {conteudo}
          </motion.div>
        )}
      </AnimatePresence>
      {aberto && telaPequena && (
        <Dialogo
          rotulo={titulo}
          entrada="baixo"
          aoFechar={() => setAberto(false)}
          className={folhaNoCelular("sm:max-w-lg")}
          cabecalho={
            <h2 className="text-xl font-semibold tracking-tight">{titulo}</h2>
          }
        >
          {conteudo}
        </Dialogo>
      )}
    </div>
  );
}

/** Cabeçalho fixo com as seções embutidas, para continuarem à mão ao rolar; a seção da rota vem abaixo. */
function Moldura({
  base,
  dados,
  arquivos,
  ajustes,
  edicao,
  aoHistoricoMudar,
  avisar,
  envioPorEmail,
  origem,
  acao,
  acaoDaBarra,
  acaoDoMeio,
  sair,
  conta,
  assistente,
  avisoDoRodape,
  aviso,
  fecharAviso,
}: MolduraProps) {
  const { pathname } = useLocation();
  // A primeira seção entra parada, no lugar do esqueleto; só a troca de seção anima.
  const [rotaInicial] = useState(pathname);
  const [navegou, setNavegou] = useState(false);
  if (!navegou && pathname !== rotaInicial) setNavegou(true);

  return (
    <ContextoDoDashboard.Provider
      value={{
        dados,
        arquivos,
        ajustes,
        edicao,
        aoHistoricoMudar,
        avisar,
        envioPorEmail,
        conta,
      }}
    >
      <div className="relative isolate min-h-svh overflow-x-clip">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-64 -z-10 mx-auto h-[28rem] max-w-4xl rounded-full bg-brilho opacity-60 blur-[120px]"
        />
        <header
          className="cabecalho-no-topo sticky top-0 z-20 border-b backdrop-blur-xl"
        >
          <div className="mx-auto flex h-14 w-full max-w-[86rem] sm:h-16 items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
            <Link
              to="/"
              className="flex shrink-0 items-center gap-2 text-lg font-semibold tracking-tight whitespace-nowrap"
            >
              <span data-logo className="flex text-primaria">
                <Marca className="size-11" />
              </span>
              hds finance
            </Link>
            <div className="flex items-center gap-3 text-sm">
              <div className="hidden sm:block">{acao}</div>
              <div
                data-acoes
                className="flex items-center gap-0.5 rounded-full sm:gap-2 sm:border sm:border-borda sm:bg-superficie/60 sm:p-1 sm:pr-1.5"
              >
                {assistente}
                <BotaoDeOcultarValores />
                <MenuDoTopo sair={sair} pessoa={conta} base={base} />
              </div>
            </div>
          </div>

          {/* No celular, as seções ficam na barra de baixo e no menu "Mais". */}
          <div className="azul mx-auto hidden w-full max-w-[86rem] items-center justify-between gap-6 px-4 sm:flex sm:px-6">
            <nav
              aria-label="Seções do dashboard"
              className="-mb-px min-w-0 overflow-x-auto [scrollbar-width:none]"
            >
              <ul className="flex w-max gap-1">
                {(base === "/painel" ? secoesDoAdmin : secoes).map(
                  ({ caminho, rotulo, icone: Icone }) => (
                    <li key={caminho}>
                      <NavLink
                        to={`${base}${caminho}`}
                        end
                        className={({ isActive }) =>
                          `relative flex items-center gap-2 px-3 py-3 text-sm whitespace-nowrap transition-colors ${
                            isActive
                              ? "font-medium text-texto"
                              : "text-texto-suave hover:text-texto"
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icone
                              aria-hidden
                              className={`size-4 ${isActive ? "text-primaria" : "opacity-70"}`}
                            />
                            {rotulo}
                            {isActive && (
                              <motion.span
                                layoutId="aba-ativa"
                                className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primaria"
                                transition={{
                                  type: "spring",
                                  stiffness: 500,
                                  damping: 40,
                                }}
                              />
                            )}
                          </>
                        )}
                      </NavLink>
                    </li>
                  ),
                )}
              </ul>
            </nav>
            {origem && (
            <p className="hidden shrink-0 items-center gap-2 text-sm text-texto-suave xl:flex">
              <origem.icone
                aria-hidden
                className="size-4 shrink-0 opacity-60"
              />
              <span className="max-w-[16rem] truncate">{origem.nome}</span>
              <span aria-hidden>·</span>
              <span>
                {periodoDosMeses(dados.meses)} · {dados.quantidade} transações
              </span>
            </p>
            )}
          </div>
        </header>

        <main className="min-w-0 px-4 pt-5 pb-barra sm:px-6 sm:pt-8 sm:pb-8 lg:py-10">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 sm:gap-8">
            <AvisoFlutuante
              aviso={aviso ?? null}
              aoFechar={fecharAviso ?? (() => {})}
            />
            <AnimatePresence mode="wait">
              <motion.div
                key={pathname}
                className="flex flex-col gap-4 sm:gap-8"
                initial={navegou ? { opacity: 0, y: 16 } : false}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: SUAVE }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
            <footer className="mt-4 flex flex-col gap-6 border-t border-borda pt-6 text-sm text-texto-suave sm:mt-0">
              {avisoDoRodape && (
                <p className="flex items-start gap-2">
                  <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 opacity-70" />
                  <span>{avisoDoRodape}</span>
                </p>
              )}
              <div className="flex items-center justify-between gap-4">
                <MarcaDoRodape />
                <Link to="/privacidade" className="transition-colors hover:text-texto">
                  Política de Privacidade
                </Link>
              </div>
            </footer>
          </div>
        </main>
        <BarraDoCelular
          base={base}
          secoes={base === "/painel" ? secoesDoAdmin : secoes}
          acao={acaoDaBarra}
          acaoDoMeio={acaoDoMeio}
          origem={origem}
          resumo={`${periodoDosMeses(dados.meses)} · ${dados.quantidade} transações`}
        />
      </div>
    </ContextoDoDashboard.Provider>
  );
}

const itemDaBarra = (ativo: boolean) =>
  `flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full text-xs font-medium transition-colors ${
    ativo
      ? "bg-primaria-suave text-primaria"
      : "text-texto-suave hover:text-texto"
  }`;

const blocoDoMais = (ativo: boolean) =>
  `flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl px-2 text-center text-sm font-medium transition-colors ${
    ativo ? "bg-primaria-suave text-primaria" : "bg-fundo text-texto"
  }`;

const acaoDoExtrato =
  "flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-borda px-4 text-sm font-medium transition-colors hover:border-primaria";

// Como no app do banco: o que se usa todo dia fica na barra; o resto, no "Mais".
const naBarra = ["", "/transacoes", "/categorias"];

type BarraProps = {
  base: string;
  secoes: { caminho: string; rotulo: string; icone: LucideIcon }[];
  acao: ReactNode;
  acaoDoMeio: ReactNode;
  origem?: { icone: LucideIcon; nome: string };
  resumo: string;
};

/** No celular, os destinos principais ficam numa barra flutuante embaixo, ao alcance do polegar. */
function BarraDoCelular({
  base,
  secoes,
  acao,
  acaoDoMeio,
  origem,
  resumo,
}: BarraProps) {
  const { pathname } = useLocation();
  const [aberto, setAberto] = useState(false);
  const telaPequena = useTelaPequena();
  const doMenu = [
    ...secoes.filter((s) => !naBarra.includes(s.caminho)),
    { caminho: "/relatorio", rotulo: "Relatório", icone: FileDown },
  ];
  const noMenu = doMenu.some((s) => pathname === `${base}${s.caminho}`);

  return (
    <>
      {/* A lista some aos poucos antes da barra, em vez de aparecer cortada em volta dela. */}
      <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-24 bg-linear-to-t from-fundo via-fundo/80 to-transparent sm:hidden" />
      <nav
        aria-label="Atalhos"
        className="fixed inset-x-4 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 grid grid-cols-[1fr_1fr_3.75rem_1fr_1fr] items-center rounded-full border border-borda bg-superficie/90 p-1 backdrop-blur-xl sm:hidden"
      >
        {naBarra.map((caminho) => {
          const secao = secoes.find((s) => s.caminho === caminho)!;
          const Icone = secao.icone;
          return (
            <NavLink
              key={caminho}
              to={`${base}${caminho}`}
              end
              className={({ isActive }) =>
                `${itemDaBarra(isActive)} ${caminho === "/categorias" ? "col-start-4" : ""}`
              }
            >
              <Icone aria-hidden className="size-5" />
              {caminho === "" ? "Início" : secao.rotulo}
            </NavLink>
          );
        })}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={aberto}
          onClick={() => setAberto(true)}
          className={itemDaBarra(noMenu)}
        >
          <Menu aria-hidden className="size-5" />
          Mais
        </button>
      </nav>
      {/* Fora da barra: o desfoque dela prenderia o pedido de senha da fatura dentro dela. */}
      {telaPequena && (
        <div className="fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 mx-auto w-fit sm:hidden">
          {acaoDoMeio}
        </div>
      )}
      {aberto && (
        <Dialogo
          rotulo="Mais"
          entrada="baixo"
          aoFechar={() => setAberto(false)}
          className={folhaNoCelular("sm:max-w-lg")}
          cabecalho={
            <h2 className="text-xl font-semibold tracking-tight">Mais</h2>
          }
        >
          <ul className={`grid gap-2 ${doMenu.length % 3 === 0 ? "grid-cols-3" : "grid-cols-2"}`}>
            {doMenu.map(({ caminho, rotulo, icone: Icone }) => (
              <li key={caminho}>
                <NavLink
                  to={`${base}${caminho}`}
                  end
                  onClick={() => setAberto(false)}
                  className={({ isActive }) => blocoDoMais(isActive)}
                >
                  <Icone aria-hidden className="size-6 text-primaria" />
                  {rotulo}
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-4 rounded-2xl bg-fundo p-4">
            {origem && (
            <div className="flex items-center gap-3">
              <span className="icone-da-lista bg-superficie">
                <origem.icone aria-hidden className="size-5 opacity-70" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{origem.nome}</span>
                <span className="text-sm text-texto-suave">{resumo}</span>
              </span>
            </div>
            )}
            {acao}
          </div>
        </Dialogo>
      )}
    </>
  );
}
