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

// Link por e-mail: o envio marca pendente e só o /callback, com sessão
// de fato, confirma como último método (especificação de Theo,
// 2026-12-30). Nunca guarda e-mail nem token, só o nome do método.
const PENDING_KEY = "ebg:pending-login-method";

export function markPendingMagicLink() {
  try {
    window.localStorage.setItem(PENDING_KEY, "magic-link");
  } catch {
    // Sem localStorage, só não lembra.
  }
}

export function confirmPendingMagicLink() {
  try {
    if (window.localStorage.getItem(PENDING_KEY) === "magic-link") {
      window.localStorage.removeItem(PENDING_KEY);
      rememberLoginMethod("magic-link");
    }
  } catch {
    // Sem localStorage, só não lembra.
  }
}
