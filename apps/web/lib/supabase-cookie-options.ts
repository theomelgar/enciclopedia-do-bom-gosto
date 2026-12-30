import type { CookieOptionsWithName } from "@supabase/ssr";

// Browser e middleware precisam escrever o mesmo cookie. HttpOnly não é
// possível aqui: o cliente do navegador lê/grava a sessão para login,
// passkey, magic link, storage e para montar o Authorization da API.
// Secure fica ligado em produção (Render/HTTPS) e desligado no dev local.
export const supabaseCookieOptions: CookieOptionsWithName = {
  path: "/",
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
};
