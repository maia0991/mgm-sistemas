// "Lembrar de mim" desmarcado: o login vale só até fechar o navegador.
// Roda antes do cliente do Supabase ser criado (importado primeiro no main.tsx):
// se a pessoa pediu para não ser lembrada e esta é uma nova sessão do
// navegador, apaga a sessão salva para pedir login de novo.
try {
  const naoLembrar = localStorage.getItem("mgm_lembrar") === "nao";
  const sessaoAtiva = sessionStorage.getItem("mgm_sessao_ativa") === "1";

  if (naoLembrar && !sessaoAtiva) {
    for (const chave of Object.keys(localStorage)) {
      if (chave.startsWith("sb-") && chave.endsWith("-auth-token")) {
        localStorage.removeItem(chave);
      }
    }
  }
} catch {
  // navegador sem armazenamento disponível: nada a fazer
}

export {};
