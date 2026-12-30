// Regressão do loop /login <-> /home após o logout na PWA instalada
// (Theo, 2026-12-30): a migração da sessão antiga guardava o resultado
// em memória e a tela de login ressuscitava a sessão depois do logout.
// Rodar com: node --test apps/web/lib/legacy-session.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createLegacySessionCache, sessionCookieNames } from "./legacy-session.js";

test("logout não restaura sessão: invalidate apaga o resultado guardado", async () => {
  const cache = createLegacySessionCache();
  const session = { user: "theo" };
  assert.equal(await cache.run(async () => session), session);
  // Segunda chamada devolve o cache, sem rodar a migração de novo.
  assert.equal(
    await cache.run(async () => {
      throw new Error("não deveria rodar");
    }),
    session,
  );

  cache.invalidate(); // logout

  // Depois do logout, a migração roda de novo e não acha sessão antiga.
  assert.equal(await cache.run(async () => null), null);
});

test("migração em andamento não regrava sessão depois do logout", async () => {
  const cache = createLegacySessionCache();
  let release;
  const pending = cache.run(
    (isCurrent) =>
      new Promise((resolve) => {
        release = () => resolve(isCurrent() ? { user: "theo" } : null);
      }),
  );
  cache.invalidate(); // logout no meio da migração
  release();
  assert.equal(await pending, null);
});

test("resultado de geração velha vira null mesmo se a fábrica devolver sessão", async () => {
  const cache = createLegacySessionCache();
  let release;
  const pending = cache.run(
    () =>
      new Promise((resolve) => {
        release = () => resolve({ user: "theo" });
      }),
  );
  cache.invalidate();
  release();
  assert.equal(await pending, null);
});

test("reset esquece o resultado sem cancelar quem está rodando", async () => {
  const cache = createLegacySessionCache();
  assert.equal(await cache.run(async () => null), null);
  cache.reset(); // login novo aposenta a cópia antiga
  const session = { user: "theo" };
  assert.equal(await cache.run(async () => session), session);
});

test("sessionCookieNames acha o cookie inteiro e os pedaços, só do projeto", () => {
  const key = "sb-abc-auth-token";
  assert.deepEqual(sessionCookieNames(`${key}=x; tema=escuro`, key), [key]);
  assert.deepEqual(sessionCookieNames(`${key}.0=x; ${key}.1=y; sb-outro-auth-token=z`, key), [
    `${key}.0`,
    `${key}.1`,
  ]);
  assert.deepEqual(sessionCookieNames("", key), []);
  assert.deepEqual(sessionCookieNames(`${key}=x`, null), []);
});
