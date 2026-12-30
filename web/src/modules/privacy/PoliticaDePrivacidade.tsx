import { ENDERECO_DO_CODIGO as CODIGO, Revelar } from '../../shared'
import { pontos } from './pontos'

const detalhes = [
  {
    titulo: 'Quem hospeda',
    texto: 'As páginas ficam na Vercel, o servidor que lê o extrato, na Render, e os dados de quem tem conta, num banco Postgres da Neon. O login é feito pelo Google. Como qualquer hospedagem, elas podem registrar dados técnicos do acesso, como IP, horário e endereço da página, pelas políticas delas. O conteúdo do seu arquivo não entra nos registros do hds finance.',
  },
  {
    titulo: 'Registros do servidor',
    texto: 'Valores, descrições, nomes e trechos do arquivo nunca são registrados. Se o arquivo tem um erro, a mensagem diz só a linha. O IP é usado em memória, por um minuto, para limitar o excesso de envios. O servidor também conta quantos arquivos a demonstração leu ou recusou e quanto tempo levou, sem nada do conteúdo: os números ficam só na memória e zeram a cada nova versão.',
  },
  {
    titulo: 'PDF, imagem e compartilhar',
    texto: 'O PDF é montado na memória do servidor e entregue a você. A imagem é desenhada no seu navegador. Ao compartilhar, o arquivo vai para o aplicativo que você escolher, e passa a valer a política dele.',
  },
  {
    titulo: 'O que a conta guarda',
    texto: 'Nome, e-mail e foto do Google; as transações dos extratos e faturas que você incluir; as compras que você confirmar dos prints da fatura aberta (a imagem é lida no seu navegador e não é enviada); a última posição de investimentos da B3 que você incluir, com nome, código, quantidade, valor, emissão e vencimento de cada ativo; as compras e vendas do Excel de negociação da B3 e o preço que você informar, para calcular quanto rendeu, tudo sem corretora nem número de conta; as categorias, limites e recorrentes que você definir; os objetivos, com os investimentos vinculados e os links que você colar, com as fotos que puser neles; as metas e os planos de aporte que você guardar, com o motivo que escrever; e o que você deixou a IA fazer; e, se criar, o token do atalho do iPhone, guardado só como resumo. Se ativar as notificações, guarda também o endereço e as chaves de cada aparelho, até você desativar ou sair da conta nele, os tipos de aviso que você desligou e o dia do último de cada tipo. A sessão dura 7 dias num cookie que o JavaScript não lê. Nada disso é usado para outra coisa nem passado a ninguém, fora o que o assistente de IA recebe quando você o usa.',
  },
  {
    titulo: 'Assistente de IA',
    texto: 'Só existe na conta e usa o Gemini, do Google, pela política dele. A análise do mês manda os totais por grupo. O chat manda o que você escreve, as últimas mensagens da conversa e, quando você pede um conselho, totais por mês e por grupo, limites e previsão do mês. As transações e as descrições delas não vão no chat. Só ao pedir sugestões de categoria vão as descrições dos gastos sem categoria, sem valores nem datas, e o Pix para pessoas fica de fora. No perfil dá para ligar as sugestões ao importar: aí essas descrições vão a cada extrato incluído. Começa desligado. No planejador de aporte, a explicação também começa desligada: se você ligar, a cada pergunta vão os códigos dos ativos, as porcentagens do plano e o que você escrever, nunca os valores nem as quantidades do plano. Sobre assinaturas, a IA só entende a pergunta: a lista e os valores saem das contas do servidor. O servidor não guarda a conversa no banco: ela some ao recarregar a página.',
  },
  {
    titulo: 'Cotações',
    texto: 'Só na conta, ao planejar um aporte: o servidor pergunta à brapi.dev o preço dos códigos dos seus ativos, sem dizer de quem são nem quanto você tem. Ao abrir os links de um objetivo, o servidor visita cada página para mostrar o título e a foto, sem dizer quem é você e sem guardar o que leu.',
  },
  {
    titulo: 'Conexão com o banco',
    texto: 'Só existe na conta do dono do projeto, que autorizou no próprio banco a leitura dos dados dele pelo Open Finance, com a Pluggy. As outras contas incluem arquivos, e nada delas passa por esse serviço. A senha do banco nunca é pedida aqui.',
  },
  {
    titulo: 'Notificações no aparelho',
    texto: 'Só existem se você ativar. Cada aviso passa pelo serviço de notificações do seu navegador (Apple, Google, Mozilla ou Microsoft), cifrado de um jeito que só o seu aparelho abre. Como ele aparece na tela bloqueada, traz nomes de grupos e de contas recorrentes, quantidades e porcentagens, nunca valores.',
  },
  {
    titulo: 'Seus direitos',
    texto: 'Pela LGPD, você pode ver, corrigir, levar e apagar os seus dados. Sem conta, o servidor não guarda nada, e a cópia do navegador sai pelo botão "Apagar" ou sozinha depois de 7 dias. Com conta, o menu do painel tem "Baixar meus dados", que entrega tudo num arquivo, e "Apagar minha conta", que apaga a conta e tudo o que ela guardou na hora. Dúvidas podem ser abertas no GitHub, sem incluir dados pessoais.',
  },
]

export function PoliticaDePrivacidade() {
  return (
    <article className="mx-auto flex max-w-6xl flex-col gap-12 px-6 pt-16 pb-24">
      <Revelar className="flex flex-col gap-4">
        <h1 className="text-5xl leading-[1.02] font-bold tracking-[-0.03em] sm:text-6xl">Política de privacidade</h1>
        <p className="max-w-[60ch] text-lg text-texto-suave">
          Esta página vale para quem usa o hds finance com ou sem conta e explica, em linguagem simples, o que acontece com os seus dados.
        </p>
      </Revelar>
      <div className="grid gap-8 md:grid-cols-2">
        {[...pontos, ...detalhes].map((p, i) => (
          <Revelar key={p.titulo} atraso={(i % 2) * 0.08}>
            <section className="flex flex-col gap-2">
              <h2 className="text-xl font-semibold tracking-tight">{p.titulo}</h2>
              <p className="max-w-[60ch] text-texto-suave">{p.texto}</p>
            </section>
          </Revelar>
        ))}
      </div>
      <Revelar>
      <p className="max-w-[60ch] text-texto-suave">
        Não precisa acreditar na palavra: o{' '}
        <a href={CODIGO} target="_blank" rel="noreferrer" className="font-medium text-primaria underline underline-offset-4">
          código é aberto
        </a>{' '}
        e dá para conferir cada promessa.
      </p>
      </Revelar>
    </article>
  )
}
