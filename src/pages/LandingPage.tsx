import { Link } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import {
  FileText,
  BarChart3,
  Smartphone,
  Package,
  CalendarCheck,
  CheckCircle,
  ArrowRight,
  MessageCircle,
  Camera,
  Wallet,
  Zap,
  BellRing,
  Headphones,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  Undo2,
  ChevronDown,
  Phone,
  Clock,
  XCircle,
} from "lucide-react";

// Logo salva no próprio site (não depende de hospedagem externa).
const logoUrl = "/logo-mgm.png";

const WHATSAPP_NUMERO = "5599984132226";
const WHATSAPP_EXIBICAO = "(99) 98413-2226";

function linkWhatsApp(texto: string) {
  return `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(texto)}`;
}

const LINK_TESTE = linkWhatsApp(
  "Olá! Quero testar o MGM Sistemas grátis por 7 dias na minha locadora."
);
// Recursos de cada plano (os planos são um em cima do outro).
const RECURSOS_BASICO = [
  "Aluguéis, devoluções e renovações",
  "Contrato e comprovante prontos",
  "Cobrança com um clique no WhatsApp",
  "Estoque, clientes e fotos na entrega",
  "Domingos e feriados no cálculo",
  "Financeiro e relatórios",
  "Treinamento e suporte incluídos",
];
const RECURSOS_MASTER = ["Emissão de notas fiscais"];
const RECURSOS_PRO = [
  "Cobrança automática dos seus clientes",
  "Automações do dia a dia",
];

const LINK_DUVIDA = linkWhatsApp(
  "Olá! Tenho uma dúvida sobre o MGM Sistemas para locadoras."
);

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary selection:text-white relative overflow-hidden transition-colors duration-300">
      {/* Luz de fundo */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[600px] bg-gradient-to-b from-primary/15 via-primary/5 to-transparent blur-3xl pointer-events-none" />

      {/* CABEÇALHO */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a href="#topo" className="flex min-w-0 items-center gap-3">
            <img
              src={logoUrl}
              alt="MGM Sistemas"
              className="h-11 w-11 shrink-0 rounded-full border border-border bg-white object-contain p-1 shadow-sm"
            />
            <div className="min-w-0">
              <p className="text-base font-black leading-tight tracking-wide text-foreground sm:text-lg">
                MGM <span className="text-primary">Sistemas</span>
              </p>
              <p className="hidden text-[11px] font-medium text-muted-foreground sm:block">
                Gestão para locadoras de equipamentos
              </p>
            </div>
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground lg:flex">
            <a href="#recursos" className="transition hover:text-foreground">Recursos</a>
            <a href="#como-funciona" className="transition hover:text-foreground">Como funciona</a>
            <a href="#planos" className="transition hover:text-foreground">Planos</a>
            <a href="#duvidas" className="transition hover:text-foreground">Dúvidas</a>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <a
              href={LINK_DUVIDA}
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-2 rounded-full border border-border bg-card/60 px-4 py-2 text-xs font-semibold text-foreground backdrop-blur-sm transition hover:bg-accent md:inline-flex"
            >
              <MessageCircle className="h-4 w-4 text-emerald-500" />
              WhatsApp
            </a>
            <Link
              to="/login"
              className="rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90"
            >
              Entrar
            </Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section id="topo" className="relative z-10 mx-auto max-w-5xl px-4 pt-12 pb-16 text-center sm:px-6 sm:pt-16">
        <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-primary backdrop-blur-sm sm:text-xs">
          <Zap className="h-3.5 w-3.5" />
          7 dias grátis · sem cartão · sem instalação
        </div>

        <h1 className="text-4xl font-black tracking-tight text-foreground sm:text-5xl md:text-6xl md:leading-[1.1]">
          Chega de controlar seus aluguéis no caderno.{" "}
          <span className="bg-gradient-to-r from-blue-600 via-cyan-500 to-blue-500 bg-clip-text text-transparent dark:from-blue-400 dark:via-cyan-400 dark:to-blue-500">
            Sua locadora organizada em um só lugar.
          </span>
        </h1>

        <p className="mx-auto mt-6 max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          Saiba na hora o que está alugado, com quem e o que está atrasado.
          Contrato pronto, cobrança pelo WhatsApp com um clique e financeiro
          organizado — por apenas{" "}
          <strong className="font-bold text-foreground">R$ 49,90 por mês</strong>.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
          <a
            href={LINK_TESTE}
            target="_blank"
            rel="noreferrer"
            className="group flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-8 text-base font-black text-primary-foreground shadow-xl shadow-primary/25 transition hover:bg-primary/90 sm:w-auto"
          >
            Testar 7 dias grátis
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </a>
          <a
            href="#como-funciona"
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-border bg-card/60 px-8 text-base font-bold text-foreground backdrop-blur-sm transition hover:bg-accent sm:w-auto"
          >
            Ver como funciona
          </a>
        </div>

        <div className="mx-auto mt-6 flex max-w-3xl flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><CheckCircle className="h-4 w-4 text-primary" /> Treinamento incluído</span>
          <span className="inline-flex items-center gap-1.5"><CheckCircle className="h-4 w-4 text-primary" /> Suporte pelo WhatsApp</span>
          <span className="inline-flex items-center gap-1.5"><CheckCircle className="h-4 w-4 text-primary" /> Celular e computador</span>
          <span className="inline-flex items-center gap-1.5"><CheckCircle className="h-4 w-4 text-primary" /> Sem taxa de implantação</span>
        </div>

        {/* ILUSTRAÇÃO DO PAINEL */}
        <div className="relative mx-auto mt-12 max-w-4xl rounded-2xl border border-border bg-card p-2 text-left shadow-2xl">
          <div className="overflow-hidden rounded-xl border border-border bg-secondary/30">
            <div className="flex h-10 items-center gap-2 border-b border-border bg-muted px-4">
              <div className="h-3 w-3 rounded-full bg-rose-500/80" />
              <div className="h-3 w-3 rounded-full bg-amber-500/80" />
              <div className="h-3 w-3 rounded-full bg-emerald-500/80" />
              <span className="ml-2 truncate font-mono text-[11px] text-muted-foreground">
                tecmgm.com.br — Tela inicial
              </span>
            </div>

            <div className="space-y-4 p-4 sm:p-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MiniStat label="Locações ativas" value="27" />
                <MiniStat label="Saídas hoje" value="4" />
                <MiniStat label="Retornos hoje" value="3" />
                <MiniStat label="Atrasadas" value="2" destaque />
              </div>

              <div className="rounded-xl border border-border bg-card p-4">
                <div className="mb-3 flex items-center gap-2">
                  <BellRing className="h-4 w-4 text-primary" />
                  <p className="text-sm font-bold text-foreground">Avisos e Cobranças</p>
                </div>
                <div className="space-y-2">
                  <LinhaAviso contrato="#1042" cliente="Construtora Alfa" info="20 peças · venceu ontem" status="Vencido" />
                  <LinhaAviso contrato="#1047" cliente="João da Obra" info="8 peças · vence hoje" status="Vencendo hoje" />
                  <LinhaAviso contrato="#1051" cliente="Reforma Silva" info="12 peças · vence em 6 dias" status="Em dia" />
                </div>
              </div>
            </div>
          </div>
          <p className="px-2 pt-2 text-center text-[11px] text-muted-foreground">
            Ilustração da tela inicial com dados de exemplo
          </p>
        </div>
      </section>

      {/* RECURSOS */}
      <section id="recursos" className="relative z-10 scroll-mt-20 border-y border-border bg-card/40 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-12 max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-widest text-primary">Recursos</span>
            <h2 className="mt-2 text-3xl font-black text-foreground md:text-4xl">
              Feito para o dia a dia de quem aluga andaimes e equipamentos
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <Feature
              icon={BellRing}
              title="Cobrança com um clique"
              text="O sistema mostra quem venceu, quem vence hoje e amanhã. Um clique abre o WhatsApp do cliente com a mensagem pronta, o valor em aberto e o Pix da sua locadora."
              destaque
            />
            <Feature
              icon={FileText}
              title="Contrato e comprovante prontos"
              text="Contrato com a logo da sua empresa e comprovante em A4 ou impressora térmica (80mm), enviado direto para o WhatsApp do cliente."
            />
            <Feature
              icon={Package}
              title="Estoque sempre certo"
              text="Veja o que está disponível e o que está na rua. O sistema não deixa alugar mais peças do que você tem."
            />
            <Feature
              icon={CalendarCheck}
              title="Domingos e feriados"
              text="Escolha se cobra domingo e cadastre os feriados: o cálculo das diárias é feito sozinho, sem erro de conta."
            />
            <Feature
              icon={Camera}
              title="Fotos na entrega"
              text="Fotografe o equipamento na saída e evite discussão quando ele voltar com avaria."
            />
            <Feature
              icon={Undo2}
              title="Devolução e renovação"
              text="Dê baixa com valor de avaria e o saldo em aberto vai direto para o contas a receber. Renove a locação com um clique."
            />
            <Feature
              icon={Wallet}
              title="Financeiro organizado"
              text="Contas a receber e a pagar, sangria de caixa e formas de pagamento: Pix, dinheiro, cartão, boleto e transferência."
            />
            <Feature
              icon={BarChart3}
              title="Relatórios"
              text="Locações ativas, atrasadas e finalizadas, faturamento e saldo em aberto, com exportação dos dados."
            />
            <Feature
              icon={Smartphone}
              title="Celular, tablet e computador"
              text="Funciona no navegador, sem instalar nada. Seus dados ficam na nuvem: se o computador quebrar, é só entrar de outro."
            />
          </div>
        </div>
      </section>

      {/* COMO FUNCIONA */}
      <section id="como-funciona" className="relative z-10 mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-primary">Como funciona</span>
          <h2 className="mt-2 text-3xl font-black text-foreground md:text-4xl">
            Você não fica sozinho em nenhum momento
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <Passo
            numero="1"
            titulo="Chame no WhatsApp"
            texto="Fale com a gente e conte como funciona a sua locadora. Em poucos minutos o seu acesso de teste está liberado."
          />
          <Passo
            numero="2"
            titulo="Treinamento pelo AnyDesk"
            texto="Acessamos o seu computador (com você na frente) e ensinamos na prática: cadastro de equipamentos, clientes, aluguel e devolução."
          />
          <Passo
            numero="3"
            titulo="Use 7 dias grátis"
            texto="Teste com a sua operação de verdade. Gostou? Continue por R$ 49,90 por mês, com tudo o que você cadastrou."
          />
        </div>
      </section>

      {/* SUPORTE */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="grid gap-6 rounded-3xl border border-primary/20 bg-primary p-8 text-primary-foreground md:grid-cols-2 md:p-12">
          <div>
            <Headphones className="mb-4 h-10 w-10" />
            <h2 className="text-2xl font-black md:text-3xl">Suporte de gente, não de robô</h2>
            <p className="mt-3 leading-relaxed opacity-90">
              Dúvida, problema ou ajuda para cadastrar? Fale direto com a nossa
              equipe pelo WhatsApp. As melhorias do sistema entram
              automaticamente, sem custo extra.
            </p>
            <a
              href={LINK_DUVIDA}
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-primary transition hover:bg-white/90"
            >
              <Phone className="h-4 w-4" />
              {WHATSAPP_EXIBICAO}
            </a>
          </div>
          <ul className="space-y-4 self-center">
            <ItemSuporte icon={MonitorSmartphone} texto="Treinamento pelo AnyDesk incluído" />
            <ItemSuporte icon={ShieldCheck} texto="Sem programa para instalar e sem taxa de implantação" />
            <ItemSuporte icon={RefreshCw} texto="Atualizações automáticas, sem custo extra" />
            <ItemSuporte icon={Clock} texto="Sem fidelidade: cancele quando quiser" />
          </ul>
        </div>
      </section>

      {/* PLANOS */}
      <section id="planos" className="relative z-10 scroll-mt-20 border-y border-border bg-card/40 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-primary">Planos</span>
            <h2 className="mt-2 text-3xl font-black text-foreground md:text-4xl">
              Preço justo, sem surpresa
            </h2>
            <p className="mt-3 text-muted-foreground">
              Comece com 7 dias grátis. Sem cartão de crédito.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div className="flex flex-col rounded-3xl border-2 border-primary bg-card p-7 shadow-xl">
              <span className="mb-3 w-fit rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">
                Disponível agora
              </span>
              <h3 className="text-xl font-black text-foreground">Básico</h3>
              <p className="mt-2">
                <span className="text-4xl font-black text-foreground">R$ 49,90</span>
                <span className="text-muted-foreground">/mês</span>
              </p>
              <ListaRecursos
                itens={RECURSOS_BASICO}
                ausentes={[...RECURSOS_MASTER, ...RECURSOS_PRO]}
              />
              <a
                href={LINK_TESTE}
                target="_blank"
                rel="noreferrer"
                className="mt-7 inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3.5 font-bold text-primary-foreground transition hover:bg-primary/90"
              >
                Testar 7 dias grátis
              </a>
            </div>

            <PlanoEmBreve
              nome="Master"
              preco="R$ 89,90"
              itens={RECURSOS_BASICO}
              extras={RECURSOS_MASTER}
              ausentes={RECURSOS_PRO}
            />
            <PlanoEmBreve
              nome="Pró"
              preco="R$ 129,90"
              itens={RECURSOS_BASICO}
              extras={[...RECURSOS_MASTER, ...RECURSOS_PRO]}
            />
          </div>
        </div>
      </section>

      {/* DÚVIDAS */}
      <section id="duvidas" className="relative z-10 mx-auto max-w-3xl scroll-mt-20 px-4 py-20 sm:px-6">
        <div className="mb-10 text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-primary">Dúvidas</span>
          <h2 className="mt-2 text-3xl font-black text-foreground md:text-4xl">Perguntas frequentes</h2>
        </div>

        <div className="space-y-3">
          <Pergunta pergunta="Preciso instalar alguma coisa?">
            Não. O MGM Sistemas funciona direto no navegador, no computador,
            tablet ou celular. É só entrar com seu e-mail e senha.
          </Pergunta>
          <Pergunta pergunta="Como funciona o teste grátis?">
            Você chama a gente no WhatsApp, liberamos o acesso e fazemos o
            treinamento pelo AnyDesk. São 7 dias usando o sistema completo, sem
            cartão de crédito. Se gostar, continua no plano Básico por R$ 49,90
            por mês, com tudo o que já cadastrou.
          </Pergunta>
          <Pergunta pergunta="Tem fidelidade? Posso cancelar?">
            Não tem fidelidade. A mensalidade é paga por Pix e você pode parar
            quando quiser.
          </Pergunta>
          <Pergunta pergunta="Meus dados ficam seguros?">
            Seus dados ficam guardados na nuvem, com acesso por login e senha.
            Cada locadora vê apenas os próprios dados. Se o computador da loja
            quebrar, é só entrar de outro aparelho.
          </Pergunta>
          <Pergunta pergunta="O sistema emite nota fiscal?">
            A emissão de notas fiscais está chegando nos planos Master e Pró.
            Quem já é cliente do Básico pode mudar de plano quando ela for
            liberada, sem perder nada.
          </Pergunta>
          <Pergunta pergunta="Funciona para quem aluga outros equipamentos além de andaime?">
            Sim. Escoras, betoneiras, marteletes, compactadores e qualquer
            equipamento alugado por diária, semana, mês ou valor fechado.
          </Pergunta>
        </div>
      </section>

      {/* CHAMADA FINAL */}
      <section className="relative z-10 border-t border-border bg-card/30 py-20">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-black text-foreground md:text-4xl">
            Teste na sua locadora por 7 dias grátis
          </h2>
          <p className="mt-4 text-muted-foreground">
            Sem cartão, sem instalação e com treinamento incluído. Depois,
            apenas R$ 49,90 por mês.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row sm:gap-4">
            <a
              href={LINK_TESTE}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-8 py-4 font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90"
            >
              <MessageCircle className="h-5 w-5" />
              Quero testar grátis
            </a>
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-full border border-border bg-card px-8 py-4 font-bold text-foreground transition hover:bg-accent"
            >
              Já sou cliente — Entrar
            </Link>
          </div>
        </div>
      </section>

      {/* RODAPÉ */}
      <footer className="relative z-10 border-t border-border py-10 text-muted-foreground">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 md:grid-cols-3">
          <div className="flex items-start gap-3">
            <img
              src={logoUrl}
              alt="MGM Sistemas"
              className="h-10 w-10 rounded-full border border-border bg-white object-contain p-1"
            />
            <div>
              <p className="font-black text-foreground">MGM Sistemas</p>
              <p className="text-xs">Sistema de gestão para locadoras de equipamentos</p>
            </div>
          </div>

          <div className="text-sm">
            <p className="mb-2 font-bold text-foreground">Contato</p>
            <a href={LINK_DUVIDA} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 transition hover:text-foreground">
              <MessageCircle className="h-4 w-4 text-emerald-500" />
              WhatsApp {WHATSAPP_EXIBICAO}
            </a>
          </div>

          <div className="text-sm">
            <p className="mb-2 font-bold text-foreground">Navegação</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <a href="#recursos" className="hover:text-foreground">Recursos</a>
              <a href="#como-funciona" className="hover:text-foreground">Como funciona</a>
              <a href="#planos" className="hover:text-foreground">Planos</a>
              <a href="#duvidas" className="hover:text-foreground">Dúvidas</a>
              <Link to="/login" className="hover:text-foreground">Entrar</Link>
            </div>
          </div>
        </div>
        <p className="mx-auto mt-8 max-w-7xl px-4 text-center text-xs sm:px-6 md:text-left">
          © {new Date().getFullYear()} MGM Sistemas. Todos os direitos reservados.
        </p>
      </footer>
    </div>
  );
}

type Icone = React.ComponentType<{ className?: string }>;

function Feature({
  icon: Icon,
  title,
  text,
  destaque = false,
}: {
  icon: Icone;
  title: string;
  text: string;
  destaque?: boolean;
}) {
  return (
    <div
      className={
        "rounded-3xl border bg-card p-6 transition duration-300 hover:-translate-y-1 hover:shadow-xl " +
        (destaque ? "border-primary/50 ring-1 ring-primary/20" : "border-border")
      }
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-lg font-bold text-foreground">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
    </div>
  );
}

function MiniStat({ label, value, destaque = false }: { label: string; value: string; destaque?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <p className="text-[11px] font-semibold uppercase text-muted-foreground">{label}</p>
      <p className={"mt-1 text-2xl font-black " + (destaque ? "text-red-600" : "text-foreground")}>{value}</p>
    </div>
  );
}

function LinhaAviso({
  contrato,
  cliente,
  info,
  status,
}: {
  contrato: string;
  cliente: string;
  info: string;
  status: "Vencido" | "Vencendo hoje" | "Em dia";
}) {
  const cores =
    status === "Vencido"
      ? { badge: "bg-red-100 text-red-700", botao: "bg-red-600", acao: "Cobrar" }
      : status === "Vencendo hoje"
      ? { badge: "bg-yellow-100 text-yellow-700", botao: "bg-yellow-500", acao: "Avisar" }
      : { badge: "bg-green-100 text-green-700", botao: "bg-green-600", acao: "Avisar" };

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/40 px-3 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-foreground">
          {contrato} — {cliente}
        </p>
        <p className="text-[11px] text-muted-foreground">{info}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className={`hidden rounded-full px-2 py-0.5 text-[10px] font-bold sm:inline ${cores.badge}`}>
          {status}
        </span>
        <span className={`rounded-full px-3 py-1 text-[11px] font-bold text-white ${cores.botao}`}>
          {cores.acao}
        </span>
      </div>
    </div>
  );
}

function Passo({ numero, titulo, texto }: { numero: string; titulo: string; texto: string }) {
  return (
    <div className="rounded-3xl border border-border bg-card p-7">
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-lg font-black text-primary-foreground">
        {numero}
      </div>
      <h3 className="text-lg font-bold text-foreground">{titulo}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{texto}</p>
    </div>
  );
}

function ItemSuporte({ icon: Icon, texto }: { icon: Icone; texto: string }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 font-semibold">
      <Icon className="h-5 w-5 shrink-0" />
      {texto}
    </li>
  );
}

function ListaRecursos({
  itens,
  extras = [],
  ausentes = [],
}: {
  itens: string[];
  extras?: string[];
  ausentes?: string[];
}) {
  return (
    <ul className="mt-6 flex-1 space-y-2.5 text-sm text-muted-foreground">
      {itens.map((t) => (
        <li key={t} className="flex gap-2">
          <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          {t}
        </li>
      ))}
      {extras.map((t) => (
        <li key={t} className="flex gap-2 font-semibold text-foreground">
          <Zap className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          {t}
        </li>
      ))}
      {ausentes.map((t) => (
        <li key={t} className="flex gap-2 text-muted-foreground/60 line-through">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/50" />
          {t}
        </li>
      ))}
    </ul>
  );
}

function PlanoEmBreve({
  nome,
  preco,
  itens,
  extras,
  ausentes = [],
}: {
  nome: string;
  preco: string;
  itens: string[];
  extras: string[];
  ausentes?: string[];
}) {
  return (
    <div className="flex flex-col rounded-3xl border border-border bg-card p-7">
      <span className="mb-3 w-fit rounded-full bg-muted px-3 py-1 text-xs font-bold text-muted-foreground">
        Em breve
      </span>
      <h3 className="text-xl font-black text-foreground">{nome}</h3>
      <p className="mt-2">
        <span className="text-4xl font-black text-foreground">{preco}</span>
        <span className="text-muted-foreground">/mês</span>
      </p>
      <ListaRecursos itens={itens} extras={extras} ausentes={ausentes} />
    </div>
  );
}

function Pergunta({ pergunta, children }: { pergunta: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-2xl border border-border bg-card p-5 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold text-foreground">
        {pergunta}
        <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{children}</p>
    </details>
  );
}
