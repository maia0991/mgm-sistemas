import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  PLANOS_PAGOS,
  normalizarPlano,
  nomePlano,
  formatarValorPlano,
} from "@/lib/planos";
import {
  Pencil,
  Ban,
  CheckCircle,
  Plus,
  X,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  KeyRound,
  Clock,
  BadgeCheck,
  Copy,
} from "lucide-react";

interface Locadora {
  id: string;
  nome: string;
  ativo: boolean;
  bloqueio_parcial?: boolean | null;
  plano?: string | null;
  data_vencimento?: string | null;
  email?: string | null;
  telefone?: string | null;
  cobranca_automatica?: boolean | null;
}

const PLANO_TESTE = "teste";
const DIAS_TESTE = 7;

// Datas no formato AAAA-MM-DD usando o fuso do navegador.
function toISODateLocal(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function hojeMaisMeses(meses: number) {
  const d = new Date();
  const dia = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + meses);
  const ultimoDia = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dia, ultimoDia));
  return toISODateLocal(d);
}

function diasRestantes(dataVencimento?: string | null) {
  if (!dataVencimento) return null;
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const venc = new Date(dataVencimento + "T00:00:00");
  return Math.ceil((venc.getTime() - hoje.getTime()) / 86400000);
}

function isTeste(l: { plano?: string | null }) {
  return (l.plano || "").trim().toLowerCase() === PLANO_TESTE;
}

interface Credenciais {
  nome: string;
  email: string;
  senha: string | null;
  vencimento: string | null;
}

const initialForm = {
  nome: "",
  email: "",
  telefone: "",
  plano: "basico",
  data_vencimento: "",
  senha: "",
};

type FiltroStatus = "todos" | "em_dia" | "proximas" | "vencidas" | "bloqueadas" | "bloqueio_parcial";

export default function AdminLocadorasPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const paramFiltro = searchParams.get("filtro");

  const [locadoras, setLocadoras] = useState<Locadora[]>([]);
  const [search, setSearch] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>(
    (paramFiltro as FiltroStatus) || "todos"
  );
  const [loadingList, setLoadingList] = useState(true);
  const [checkingAccess, setCheckingAccess] = useState(true);

  const [openModal, setOpenModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Locadora | null>(null);
  const [form, setForm] = useState(initialForm);
  const [trialMode, setTrialMode] = useState(false);
  const [credenciais, setCredenciais] = useState<Credenciais | null>(null);
  // Locadora de teste sendo convertida em cliente (escolha do plano).
  const [permanenteLoc, setPermanenteLoc] = useState<Locadora | null>(null);
  // Valor mensal de cada plano (tabela public.planos).
  const [valoresPlanos, setValoresPlanos] = useState<Record<string, number | null>>({});

  useEffect(() => {
    // public.planos ainda não está nos tipos gerados do Supabase.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    void (supabase as any)
      .from("planos")
      .select("codigo, valor")
      .then(({ data }: { data: { codigo: string; valor: number | null }[] | null }) => {
        const mapa: Record<string, number | null> = {};
        for (const p of data ?? []) mapa[p.codigo] = p.valor;
        setValoresPlanos(mapa);
      });
  }, []);

  // Estados para o modal de redefinir senha da locadora
  const [openPasswordModal, setOpenPasswordModal] = useState(false);
  const [locadoraParaSenha, setLocadoraParaSenha] = useState<Locadora | null>(null);
  const [novaSenhaAdmin, setNovaSenhaAdmin] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    void checkAccessAndLoad();
  }, []);

  // Atualiza o filtro se o parâmetro da URL mudar
  useEffect(() => {
    if (paramFiltro) {
      setFiltroStatus(paramFiltro as FiltroStatus);
    }
  }, [paramFiltro]);

  async function checkAccessAndLoad() {
    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        navigate("/login", { replace: true });
        return;
      }

      const { data: roleData, error: roleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", authData.user.id)
        .maybeSingle();

      if (roleError) {
        toast.error("Erro ao validar acesso");
        navigate("/", { replace: true });
        return;
      }

      if (roleData?.role !== "admin") {
        toast.error("Acesso restrito ao administrador");
        navigate("/", { replace: true });
        return;
      }

      await fetchLocadoras();
    } catch (error) {
      console.error("Erro ao validar acesso:", error);
      navigate("/", { replace: true });
    } finally {
      setCheckingAccess(false);
    }
  }

  async function fetchLocadoras() {
    try {
      setLoadingList(true);

      const { data, error } = await supabase
        .from("locadoras")
        .select(
          "id, nome, ativo, bloqueio_parcial, plano, data_vencimento, email, telefone, cobranca_automatica"
        )
        .order("nome");

      if (error) {
        console.error("Erro ao carregar locadoras:", error);
        toast.error("Erro ao carregar locadoras");
        return;
      }

      setLocadoras((data as Locadora[]) || []);
    } catch (error) {
      console.error("Erro ao carregar locadoras:", error);
      toast.error("Erro inesperado ao carregar locadoras");
    } finally {
      setLoadingList(false);
    }
  }

  function openCreateModal() {
    setEditing(null);
    setTrialMode(false);
    setForm(initialForm);
    setOpenModal(true);
  }

  function openTrialModal() {
    setEditing(null);
    setTrialMode(true);
    setForm(initialForm);
    setOpenModal(true);
  }

  function handleEdit(locadora: Locadora) {
    setEditing(locadora);
    setTrialMode(false);

    setForm({
      nome: locadora.nome || "",
      email: locadora.email || "",
      telefone: locadora.telefone || "",
      plano: normalizarPlano(locadora.plano),
      data_vencimento: locadora.data_vencimento || "",
      senha: "",
    });

    setOpenModal(true);
  }

  function closeModal() {
    setOpenModal(false);
    setEditing(null);
    setTrialMode(false);
    setForm(initialForm);
  }

  function openPasswordModalFunc(locadora: Locadora) {
    setLocadoraParaSenha(locadora);
    setNovaSenhaAdmin("");
    setOpenPasswordModal(true);
  }

  async function alterarSenhaLocadora() {
    if (!locadoraParaSenha) return;
    if (!novaSenhaAdmin.trim() || novaSenhaAdmin.trim().length < 6) {
      toast.error("A nova senha deve ter pelo menos 6 caracteres");
      return;
    }

    try {
      setSavingPassword(true);
      
      const { data, error } = await (supabase.rpc as any)(
        "admin_update_locadora_password",
        {
          p_locadora_id: locadoraParaSenha.id,
          p_new_password: novaSenhaAdmin.trim(),
        }
      );

      if (error) {
        throw error;
      }

      if (data?.error) {
        toast.error(data.error);
        return;
      }

      toast.success("Senha da locadora alterada com sucesso!");
      setOpenPasswordModal(false);
      setLocadoraParaSenha(null);
      setNovaSenhaAdmin("");
    } catch (error: any) {
      console.error("Erro ao alterar senha:", error);
      toast.error("Erro ao alterar senha da locadora");
    } finally {
      setSavingPassword(false);
    }
  }

  async function salvarLocadora() {
    if (!form.nome.trim()) {
      toast.error("Informe o nome da locadora");
      return;
    }

    if (!editing) {
      if (!form.email.trim()) {
        toast.error("Informe o email de login da locadora");
        return;
      }

      // No teste a senha é opcional: se ficar vazia, o sistema gera uma.
      if (!trialMode && !form.senha.trim()) {
        toast.error("Informe a senha inicial da locadora");
        return;
      }

      if (form.senha.trim() && form.senha.trim().length < 6) {
        toast.error("A senha inicial deve ter pelo menos 6 caracteres");
        return;
      }
    }

    try {
      setSaving(true);

      if (editing) {
        const { error } = await supabase
          .from("locadoras")
          .update({
            nome: form.nome.trim(),
            email: form.email.trim() || null,
            telefone: form.telefone.trim() || null,
            plano: normalizarPlano(form.plano),
            data_vencimento: form.data_vencimento || null,
          })
          .eq("id", editing.id);

        if (error) {
          console.error("Erro ao atualizar locadora:", error);
          toast.error("Erro ao atualizar locadora");
          return;
        }

        toast.success("Locadora atualizada com sucesso!");
      } else {
        const { data, error } = await supabase.functions.invoke(
          "create-locadora-user",
          {
            body: trialMode
              ? {
                  trial: true,
                  nome: form.nome.trim(),
                  email: form.email.trim(),
                  telefone: form.telefone.trim() || null,
                  password: form.senha.trim() || undefined,
                }
              : {
                  nome: form.nome.trim(),
                  email: form.email.trim(),
                  telefone: form.telefone.trim() || null,
                  plano: normalizarPlano(form.plano),
                  data_vencimento: form.data_vencimento || null,
                  password: form.senha.trim(),
                },
          }
        );

        if (error) {
          console.error("Erro bruto ao criar locadora:", error);

          let mensagem = "Erro ao criar locadora";

          try {
            const context = (error as any)?.context;

            if (context) {
              const text = await context.text();
              const json = JSON.parse(text);

              if (json?.error) {
                mensagem = json.error;
              }
            }
          } catch (parseError) {
            console.error(parseError);
          }

          toast.error(mensagem);
          return;
        }

        if (data?.error) {
          toast.error(data.error);
          return;
        }

        if (trialMode) {
          setCredenciais({
            nome: form.nome.trim(),
            email: form.email.trim().toLowerCase(),
            senha: data?.senha_gerada ?? (form.senha.trim() || null),
            vencimento: data?.data_vencimento ?? null,
          });
          toast.success(`Conta de teste de ${DIAS_TESTE} dias criada!`);
        } else {
          toast.success("Locadora criada com sucesso!");
        }
      }

      closeModal();
      await fetchLocadoras();
    } catch (error) {
      console.error("Erro ao salvar locadora:", error);
      toast.error("Erro inesperado ao salvar locadora");
    } finally {
      setSaving(false);
    }
  }

  // Mantém a MESMA conta (login, clientes, equipamentos e locações)
  // e troca o plano de teste pelo plano pago escolhido.
  async function tornarPermanente(
    loc: Locadora,
    plano: "basico" | "master" | "pro"
  ) {
    const novoVencimento = hojeMaisMeses(1);

    try {
      const { error } = await supabase
        .from("locadoras")
        .update({
          plano,
          data_vencimento: novoVencimento,
          ativo: true,
          bloqueio_parcial: false,
          cobranca_automatica: true,
        })
        .eq("id", loc.id);

      if (error) {
        console.error("Erro ao tornar permanente:", error);
        toast.error("Erro ao tornar a conta permanente");
        return;
      }

      setPermanenteLoc(null);
      toast.success(
        `"${loc.nome}" agora é cliente do plano ${nomePlano(plano)}!`
      );
      await fetchLocadoras();
    } catch (error) {
      console.error(error);
      toast.error("Erro inesperado");
    }
  }

  function mensagemAcesso(c: Credenciais) {
    const venc = c.vencimento
      ? c.vencimento.split("-").reverse().join("/")
      : "";
    return (
      `Pronto, ${c.nome}! Seu acesso de teste já está liberado.\n\n` +
      `Site: https://www.tecmgm.com.br\n` +
      `Login: ${c.email}\n` +
      (c.senha ? `Senha: ${c.senha}\n` : "") +
      (venc ? `Teste válido até: ${venc}\n` : "") +
      `\nQualquer dúvida é só me chamar aqui.`
    );
  }

  async function copiarMensagem(c: Credenciais) {
    try {
      await navigator.clipboard.writeText(mensagemAcesso(c));
      toast.success("Mensagem copiada!");
    } catch {
      toast.error("Não foi possível copiar. Selecione o texto e copie.");
    }
  }

  async function toggleAtivo(loc: Locadora) {
    try {
      const { error } = await supabase
        .from("locadoras")
        .update({ ativo: !loc.ativo })
        .eq("id", loc.id);

      if (error) {
        console.error("Erro ao alterar status:", error);
        toast.error("Erro ao alterar status");
        return;
      }

      toast.success(
        loc.ativo
          ? "Locadora bloqueada totalmente!"
          : "Locadora desbloqueada!"
      );

      await fetchLocadoras();
    } catch (error) {
      console.error(error);
      toast.error("Erro inesperado");
    }
  }

  // Liga/desliga a geração automática da cobrança Pix da mensalidade
  // (feita todo dia pela função gerar-cobrancas-automaticas).
  async function toggleCobrancaAutomatica(loc: Locadora) {
    const ligar = !loc.cobranca_automatica;
    if (
      ligar &&
      !window.confirm(
        `Ligar a cobrança automática de "${loc.nome}"?\n\n` +
          `O sistema vai gerar sozinho o Pix da mensalidade 5 dias antes de cada vencimento` +
          (loc.data_vencimento
            ? ` (próximo: ${loc.data_vencimento.split("-").reverse().join("/")}).`
            : ".")
      )
    ) {
      return;
    }

    const { error } = await supabase
      .from("locadoras")
      .update({ cobranca_automatica: ligar })
      .eq("id", loc.id);

    if (error) {
      console.error("Erro ao alterar cobrança automática:", error);
      toast.error("Erro ao alterar cobrança automática");
      return;
    }

    toast.success(
      ligar ? "Cobrança automática ligada!" : "Cobrança automática desligada!"
    );
    await fetchLocadoras();
  }

  async function toggleBloqueioParcial(loc: Locadora) {
    try {
      const { error } = await supabase
        .from("locadoras")
        .update({
          bloqueio_parcial: !loc.bloqueio_parcial,
        })
        .eq("id", loc.id);

      if (error) {
        console.error("Erro bloqueio parcial:", error);
        toast.error("Erro ao alterar bloqueio parcial");
        return;
      }

      toast.success(
        loc.bloqueio_parcial
          ? "Bloqueio parcial removido!"
          : "Bloqueio parcial ativado!"
      );

      await fetchLocadoras();
    } catch (error) {
      console.error(error);
      toast.error("Erro inesperado");
    }
  }

  async function handleDeleteLocadora(loc: Locadora) {
    const confirmou = window.confirm(
      `Deseja realmente apagar a locadora "${loc.nome}"?\n\nEssa ação não pode ser desfeita.`
    );

    if (!confirmou) return;

    try {
      const { error } = await supabase
        .from("locadoras")
        .delete()
        .eq("id", loc.id);

      if (error) {
        console.error("Erro ao apagar locadora:", error);
        toast.error("Erro ao apagar locadora");
        return;
      }

      toast.success("Locadora apagada com sucesso!");

      await fetchLocadoras();
    } catch (error) {
      console.error("Erro inesperado ao apagar:", error);
      toast.error("Erro inesperado ao apagar");
    }
  }

  // Lógica de cálculo de datas para os filtros
  const hojeStr = new Date().toISOString().split("T")[0];
  const hojeDate = new Date(hojeStr);

  const daqui5DiasDate = new Date(hojeDate);
  daqui5DiasDate.setDate(hojeDate.getDate() + 5);
  const daqui5DiasStr = daqui5DiasDate.toISOString().split("T")[0];

  const filtered = locadoras.filter((l) => {
    const matchSearch = l.nome.toLowerCase().includes(search.toLowerCase());
    if (!matchSearch) return false;

    const venc = l.data_vencimento;

    if (filtroStatus === "em_dia") {
      return l.ativo && !l.bloqueio_parcial && (!venc || venc >= hojeStr);
    }
    if (filtroStatus === "proximas") {
      return l.ativo && venc && venc >= hojeStr && venc <= daqui5DiasStr;
    }
    if (filtroStatus === "vencidas") {
      return l.ativo && venc && venc < hojeStr;
    }
    if (filtroStatus === "bloqueadas") {
      return !l.ativo;
    }
    if (filtroStatus === "bloqueio_parcial") {
      return Boolean(l.bloqueio_parcial);
    }

    return true; // "todos"
  });

  if (checkingAccess) {
    return (
      <Layout>
        <p className="p-8 text-muted-foreground">Validando acesso...</p>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <h1 className="text-3xl font-bold">Locadoras</h1>

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={openTrialModal}>
              <Clock className="mr-2 h-4 w-4" />
              Teste {DIAS_TESTE} dias
            </Button>

            <Button type="button" onClick={openCreateModal}>
              <Plus className="mr-2 h-4 w-4" />
              Nova Locadora
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          <Input
            placeholder="Buscar por nome..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={filtroStatus === "todos" ? "default" : "outline"}
              size="sm"
              onClick={() => setFiltroStatus("todos")}
            >
              Todas ({locadoras.length})
            </Button>
            <Button
              type="button"
              variant={filtroStatus === "em_dia" ? "default" : "outline"}
              size="sm"
              onClick={() => setFiltroStatus("em_dia")}
            >
              Em Dia
            </Button>
            <Button
              type="button"
              variant={filtroStatus === "proximas" ? "default" : "outline"}
              size="sm"
              onClick={() => setFiltroStatus("proximas")}
            >
              Próx. ao Vencimento
            </Button>
            <Button
              type="button"
              variant={filtroStatus === "vencidas" ? "default" : "outline"}
              size="sm"
              onClick={() => setFiltroStatus("vencidas")}
            >
              Vencidas
            </Button>
            <Button
              type="button"
              variant={filtroStatus === "bloqueadas" ? "default" : "outline"}
              size="sm"
              onClick={() => setFiltroStatus("bloqueadas")}
            >
              Bloqueadas
            </Button>
            <Button
              type="button"
              variant={filtroStatus === "bloqueio_parcial" ? "default" : "outline"}
              size="sm"
              onClick={() => setFiltroStatus("bloqueio_parcial")}
            >
              Bloq. Parcial
            </Button>
          </div>
        </div>

        {loadingList ? (
          <p>Carregando...</p>
        ) : filtered.length === 0 ? (
          <p className="text-muted-foreground">
            Nenhuma locadora encontrada com este filtro.
          </p>
        ) : (
          filtered.map((l) => (
            <div key={l.id} className="space-y-3 rounded-xl border p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {l.nome}
                    {isTeste(l) &&
                      (() => {
                        const dias = diasRestantes(l.data_vencimento);
                        const vencido = dias !== null && dias < 0;
                        return (
                          <span
                            className={
                              "rounded-full px-2 py-0.5 text-xs font-medium " +
                              (vencido
                                ? "bg-destructive/15 text-destructive"
                                : "bg-amber-500/15 text-amber-600")
                            }
                          >
                            {vencido
                              ? "Teste vencido"
                              : dias === null
                                ? "Teste"
                                : `Teste · ${dias} ${dias === 1 ? "dia" : "dias"}`}
                          </span>
                        );
                      })()}
                  </p>

                  <p className="text-sm text-muted-foreground">
                    Status login: {l.ativo ? "Ativa" : "Bloqueada"}
                  </p>

                  <p className="text-sm text-muted-foreground">
                    Bloqueio parcial:{" "}
                    {l.bloqueio_parcial ? "Ativado" : "Desligado"}
                  </p>

                  <p className="text-sm text-muted-foreground">
                    Plano: {nomePlano(l.plano)}
                  </p>

                  <p className="text-sm text-muted-foreground">
                    Vencimento: {l.data_vencimento || "—"}
                  </p>

                  <p className="text-sm text-muted-foreground">
                    Email: {l.email || "—"}
                  </p>

                  <p className="text-sm text-muted-foreground">
                    Telefone: {l.telefone || "—"}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => handleEdit(l)}
                    title="Editar"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => openPasswordModalFunc(l)}
                    title="Alterar senha"
                  >
                    <KeyRound className="h-4 w-4" />
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => toggleBloqueioParcial(l)}
                    title={
                      l.bloqueio_parcial
                        ? "Remover bloqueio parcial"
                        : "Ativar bloqueio parcial"
                    }
                  >
                    {l.bloqueio_parcial ? (
                      <ShieldCheck className="h-4 w-4" />
                    ) : (
                      <ShieldAlert className="h-4 w-4" />
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => toggleAtivo(l)}
                    title={l.ativo ? "Bloqueio total" : "Desbloquear login"}
                  >
                    {l.ativo ? (
                      <Ban className="h-4 w-4" />
                    ) : (
                      <CheckCircle className="h-4 w-4" />
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => handleDeleteLocadora(l)}
                    title="Apagar locadora"
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                {isTeste(l) && (
                  <Button type="button" onClick={() => setPermanenteLoc(l)}>
                    <BadgeCheck className="mr-2 h-4 w-4" />
                    Tornar permanente
                  </Button>
                )}

                {!isTeste(l) && (
                  <Button
                    type="button"
                    variant={l.cobranca_automatica ? "default" : "outline"}
                    onClick={() => toggleCobrancaAutomatica(l)}
                    title="Gera o Pix da mensalidade sozinho, 5 dias antes do vencimento"
                  >
                    {l.cobranca_automatica
                      ? "Cobrança automática: ligada"
                      : "Cobrança automática: desligada"}
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => toggleBloqueioParcial(l)}
                >
                  {l.bloqueio_parcial
                    ? "Remover bloqueio parcial"
                    : "Ativar bloqueio parcial"}
                </Button>

                <Button
                  type="button"
                  variant={l.ativo ? "destructive" : "outline"}
                  onClick={() => toggleAtivo(l)}
                >
                  {l.ativo ? "Bloqueio total" : "Desbloquear login"}
                </Button>

                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => handleDeleteLocadora(l)}
                >
                  Apagar Locadora
                </Button>
              </div>
            </div>
          ))
        )}

        {/* Modal de Criar / Editar Locadora */}
        {openModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-lg rounded-2xl bg-card p-6 shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold">
                  {editing
                    ? "Editar Locadora"
                    : trialMode
                      ? `Conta de teste (${DIAS_TESTE} dias)`
                      : "Nova Locadora"}
                </h2>

                <Button type="button" variant="ghost" onClick={closeModal}>
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-4">
                {trialMode && (
                  <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                    A conta fica liberada por {DIAS_TESTE} dias. Se o cliente
                    fechar, use <strong>Tornar permanente</strong> na lista: o
                    login e os dados continuam os mesmos.
                  </p>
                )}

                <div className="space-y-2">
                  <Label>Nome</Label>

                  <Input
                    value={form.nome}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        nome: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label>Email de login</Label>

                  <Input
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                  />
                </div>

                {!editing && (
                  <div className="space-y-2">
                    <Label>
                      Senha inicial
                      {trialMode && (
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          (deixe vazio para gerar automaticamente)
                        </span>
                      )}
                    </Label>

                    <Input
                      type="password"
                      value={form.senha}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          senha: e.target.value,
                        }))
                      }
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label>Telefone</Label>

                  <Input
                    value={form.telefone}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        telefone: e.target.value,
                      }))
                    }
                  />
                </div>

                {!trialMode && (
                <>
                <div className="space-y-2">
                  <Label>Plano</Label>

                  <select
                    value={form.plano}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        plano: e.target.value,
                      }))
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    {form.plano === "teste" && (
                      <option value="teste">Teste (7 dias)</option>
                    )}
                    {PLANOS_PAGOS.map((p) => (
                      <option key={p.codigo} value={p.codigo}>
                        {p.nome} — {formatarValorPlano(valoresPlanos[p.codigo])}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">
                    {PLANOS_PAGOS.find((p) => p.codigo === form.plano)?.descricao ??
                      "Conta de teste."}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Data de vencimento</Label>

                  <Input
                    type="date"
                    value={form.data_vencimento}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        data_vencimento: e.target.value,
                      }))
                    }
                  />
                </div>
                </>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={closeModal}
                  >
                    Cancelar
                  </Button>

                  <Button
                    type="button"
                    onClick={salvarLocadora}
                    disabled={saving}
                  >
                    {saving ? "Salvando..." : "Salvar"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Alterar Senha da Locadora */}
        {openPasswordModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-md rounded-2xl bg-card p-6 shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold">
                  Alterar Senha: {locadoraParaSenha?.nome}
                </h2>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setOpenPasswordModal(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Nova Senha</Label>
                  <Input
                    type="password"
                    placeholder="Mínimo de 6 caracteres"
                    value={novaSenhaAdmin}
                    onChange={(e) => setNovaSenhaAdmin(e.target.value)}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpenPasswordModal(false)}
                  >
                    Cancelar
                  </Button>

                  <Button
                    type="button"
                    onClick={alterarSenhaLocadora}
                    disabled={savingPassword}
                  >
                    {savingPassword ? "Salvando..." : "Atualizar Senha"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {permanenteLoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-lg rounded-2xl bg-card p-6 shadow-2xl">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-xl font-bold">
                  Tornar permanente: {permanenteLoc.nome}
                </h2>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setPermanenteLoc(null)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <p className="mb-4 text-sm text-muted-foreground">
                Escolha o plano. O login e todos os dados cadastrados no teste
                continuam iguais. Próximo vencimento:{" "}
                {hojeMaisMeses(1).split("-").reverse().join("/")}, com a cobrança
                Pix automática ligada.
              </p>

              <div className="space-y-2">
                {PLANOS_PAGOS.map((p) => (
                  <button
                    key={p.codigo}
                    type="button"
                    onClick={() => tornarPermanente(permanenteLoc, p.codigo)}
                    className="w-full rounded-xl border p-4 text-left transition-colors hover:border-primary hover:bg-primary/5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{p.nome}</span>
                      <span className="text-sm text-muted-foreground">
                        {formatarValorPlano(valoresPlanos[p.codigo])}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {p.descricao}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {credenciais && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-lg rounded-2xl bg-card p-6 shadow-2xl">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold">Acesso de teste criado</h2>

                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setCredenciais(null)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <p className="mb-2 text-sm text-muted-foreground">
                Envie esta mensagem para o cliente. A senha não aparece de
                novo depois que esta janela for fechada.
              </p>

              <pre className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">
                {mensagemAcesso(credenciais)}
              </pre>

              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCredenciais(null)}
                >
                  Fechar
                </Button>

                <Button
                  type="button"
                  onClick={() => copiarMensagem(credenciais)}
                >
                  <Copy className="mr-2 h-4 w-4" />
                  Copiar mensagem
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}