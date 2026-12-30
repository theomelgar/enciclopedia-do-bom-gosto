// Último método de login usado neste navegador (Theo, 2026-12-30, como
// Render e Supabase): só o nome do método em localStorage, nenhum dado de
// conta. Serve para a tela de login marcar "Último usado" e destacar o
// botão certo. Sobrevive ao logout de propósito — é justamente depois de
// sair que a lembrança ajuda.
export type LoginMethod = "passkey" | "password" | "magic-link";

const STORAGE_KEY = "ebg:last-login-method";

export function readLastLoginMethod(): LoginMethod | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "passkey" || value === "password" || value === "magic-link"
      ? value
      : null;
  } catch {
    return null;
  }
}

export function rememberLoginMethod(method: LoginMethod) {
  try {
    window.localStorage.setItem(STORAGE_KEY, method);
  } catch {
    // Sem localStorage (modo privado etc.), só não lembra.
  }
}
