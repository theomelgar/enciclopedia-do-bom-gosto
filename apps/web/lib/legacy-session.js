// Cache da migração da sessão antiga (localStorage -> cookie) e nomes dos
// pedaços do cookie de sessão. Lógica pura, sem Supabase nem DOM, para o
// teste de regressão "logout não restaura sessão" rodar em node --test.
//
// O defeito do loop /login <-> /home (Theo, 2026-12-30, PWA instalada):
// o resultado da migração ficava guardado em memória para sempre. No
// logout o cookie era apagado, mas a tela de login recebia a sessão
// antiga desse cache e mandava para /home; o middleware, sem cookie,
// devolvia para /login. Por isso o cache tem duas formas de morrer:
// reset() esquece o resultado guardado e invalidate() também cancela
// uma migração ainda em andamento, que não pode regravar a sessão
// depois do logout.

export function createLegacySessionCache() {
  let promise = null;
  let generation = 0;

  return {
    // Roda a migração uma vez e guarda a promessa. A fábrica recebe
    // isCurrent() para abortar se um logout invalidar no meio do caminho;
    // mesmo que ela devolva uma sessão, resultado de geração velha
    // vira null aqui.
    run(factory) {
      if (promise) return promise;
      const gen = generation;
      promise = (async () => {
        const session = await factory(() => gen === generation);
        return gen === generation ? session : null;
      })();
      return promise;
    },
    // Esquece o resultado guardado, sem cancelar quem já está rodando.
    // Usado quando uma sessão nova aposenta a cópia antiga.
    reset() {
      promise = null;
    },
    // Logout: esquece o resultado e cancela a migração em andamento.
    invalidate() {
      generation += 1;
      promise = null;
    },
  };
}

// Nomes do cookie de sessão presentes no document.cookie: o inteiro
// (sb-<projeto>-auth-token) e os pedaços (.0, .1, ...) quando a sessão
// não cabe num cookie só. Só esses; cookie de outro projeto fica.
export function sessionCookieNames(cookieHeader, key) {
  if (!cookieHeader || !key) return [];
  return cookieHeader
    .split(";")
    .map((part) => part.split("=")[0].trim())
    .filter((name) => name === key || name.startsWith(`${key}.`));
}
