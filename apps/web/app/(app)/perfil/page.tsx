"use client";

import { useRouter } from "next/navigation";
import { clearLegacySessionStorage, supabase } from "@/lib/supabase-client";
import { useSpaceMembers } from "@/hooks/use-space-members";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { LogOut, Sun, Moon, Monitor, Pencil, Plus, Trash2, User, KeyRound, Copy, CheckCircle2, AlertCircle, X } from "lucide-react";
import Link from "next/link";
import { useApiTokens, useCreateApiToken, useRevokeApiToken } from "@/hooks/use-api-tokens";
import {
  seasonalEnabled,
  setSeasonalEnabled,
  seasonalGranularity,
  setSeasonalGranularity,
  type SeasonalGranularity,
} from "@/lib/seasonal";
import { RowsSkeleton, Spinner } from "@/components/Skeleton";
import { useMe } from "@/hooks/use-me";
import { useRemoveAvatar, useUploadAvatar } from "@/hooks/use-profile";
import { Dialog } from "@/components/Dialog";
import { useAvatarUrl } from "@/hooks/use-avatar-url";
import { AvatarPhoto } from "@/components/AvatarPhoto";

export default function PerfilPage() {
  const { data: members, isLoading } = useSpaceMembers();
  const router = useRouter();
  const { data: me } = useMe();
  const { data: avatar } = useAvatarUrl(!!me?.user.avatarUrl);
  const uploadAvatar = useUploadAvatar();
  const removeAvatar = useRemoveAvatar();
  const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false);
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [registeringPasskey, setRegisteringPasskey] = useState(false);
  // Aviso da passkey sem alert() do navegador (Theo, 2026-12-29):
  // toast acessível na própria seção, anunciado por role status/alert
  // e dispensável pelo botão Fechar, sem travar a tela.
  const [passkeyNotice, setPasskeyNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  // Acesso para agentes (ADR-006, Theo em 2026-12-29): leitura, sem expiração,
  // último uso visível aqui. Token em claro só aparece na criação.
  const { data: apiTokens } = useApiTokens();
  const createApiToken = useCreateApiToken();
  const revokeApiToken = useRevokeApiToken();
  const [tokenName, setTokenName] = useState("");
  const [newToken, setNewToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // Sazonalidade configurável (Theo, 2026-12-29 às 20:03: "Deixa
  // configurado para a pessoa poder escolher."): liga/desliga e mês ou
  // dia, aqui no Perfil; a sugestão aparece na Home.
  const [seasonalOn, setSeasonalOn] = useState(true);
  const [granularity, setGranularity] = useState<SeasonalGranularity>("month");
  useEffect(() => {
    setSeasonalOn(seasonalEnabled());
    setGranularity(seasonalGranularity());
  }, []);
  useEffect(() => setMounted(true), []);

  async function handleSignOut() {
    setSigningOut(true);
    clearLegacySessionStorage();
    await supabase.auth.signOut();
    router.replace("/login");
  }

  async function handleRegisterPasskey() {
    setPasskeyNotice(null);
    setRegisteringPasskey(true);
    const { data, error } = await supabase.auth.registerPasskey();
    setRegisteringPasskey(false);
    if (error) {
     setPasskeyNotice({ kind: "error", text: "Não deu pra cadastrar: " + error.message });
     return;
    }
    setPasskeyNotice({ kind: "success", text: `Passkey "${data.friendly_name}" cadastrada!` });
  }

  return (
    <main id="conteudo" tabIndex={-1} className="min-h-screen p-4 flex flex-col gap-6 md:max-w-lg md:mx-auto md:pt-10">
      <header>
        <h1 className="font-display text-xl text-text">Perfil</h1>
        {/* Perfil como ambiente de configuração (Theo, 2026-12-29 às
            20:04: "Você vai ter que criar então um perfil, um ambiente de
            configuração, certo?"): seções escritas e claras — conta e
            foto, espaço e membros, sugestões da época, acesso para
            agentes, segurança e aparência. Retrospectiva não mora aqui
            (correção dele às 20:04): ela aparece na Home, só em dezembro,
            como primeiro bloco. */}
        <p className="mt-1 text-sm text-neutral">
          Sua conta e as configurações da enciclopédia, num lugar só.
        </p>
      </header>
      <section className="flex items-center gap-4">
        {/* Clicar na foto amplia (Lightbox); trocar é só pelo botão
            explícito "Editar foto" — pedido de Theo em 2026-12-29 às
            19:19. Antes, clicar na foto caía direto na troca. */}
        <div className="relative shrink-0">
          {avatar?.url ? (
            <AvatarPhoto url={avatar.url} name={me?.user?.name ?? "você"} sizeClassName="h-16 w-16" iconSize={28} />
          ) : (
            // Sem foto: clicar no círculo é adicionar (estados definidos
            // por Theo em 2026-12-29 às 19:22).
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={uploadAvatar.isPending}
              aria-label="Adicionar foto de perfil"
              className="flex h-16 w-16 items-center justify-center rounded-full bg-surface ring-1 ring-neutral/20 active:scale-[0.97] transition-transform disabled:opacity-60"
            >
              <User size={28} aria-hidden="true" className="text-neutral" />
            </button>
          )}
          {uploadAvatar.isPending && (
            <span role="status" aria-label="Enviando foto" className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60">
              <span aria-hidden="true" className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            </span>
          )}
        </div>
        <div className="flex flex-col items-start gap-1">
          <p className="text-text font-medium">{me?.user?.name}</p>
          <p className="text-neutral text-sm">{me?.user?.email}</p>
          <div className="mt-1 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={uploadAvatar.isPending}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-neutral/75 bg-surface px-4 text-sm font-medium text-primary-accent active:scale-[0.98] disabled:opacity-60"
            >
              {avatar?.url ? <Pencil size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
              {uploadAvatar.isPending ? "Enviando foto…" : avatar?.url ? "Editar foto" : "Adicionar foto"}
            </button>
            {avatar?.url && (
              <button
                type="button"
                onClick={() => setConfirmRemovePhoto(true)}
                disabled={removeAvatar.isPending}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-destructive bg-surface px-4 text-sm font-medium text-destructive active:scale-[0.98] disabled:opacity-60"
              >
                <Trash2 size={15} aria-hidden="true" />
                Excluir foto
              </button>
            )}
          </div>
          <input
            ref={avatarInputRef}
            aria-label="Editar foto de perfil"
            type="file"
            accept="image/*,.heic,.heif"
            className="sr-only"
            disabled={uploadAvatar.isPending}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadAvatar.mutate(f); e.target.value = ""; }}
          />
        </div>
      </section>
      <section>
        <h2 className="font-display text-sm text-neutral uppercase tracking-wide mb-2">Espaço e membros</h2>
        {isLoading && <RowsSkeleton count={2} label="Carregando membros do espaço" />}
        <ul className="flex flex-col gap-1">
          {members?.map((m) => (
            <li key={m.id} className="flex items-center justify-between rounded-xl bg-surface px-3 py-3 text-sm">
                
              <div className="flex gap-2 items-center">
                <AvatarPhoto url={m.user.avatarUrl} name={m.user.name} sizeClassName="h-16 w-16" iconSize={28} />
              <div className="flex flex-col">
                <span className="text-text">{m.user.name}</span>
                <span className="text-neutral text-xs">{m.user.email}</span>
              </div>
              </div>
              {m.role === "OWNER" && (
                <span className="text-xs text-neutral rounded-full bg-background px-2 py-0.5">Dono</span>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="font-display text-sm text-neutral uppercase tracking-wide mb-2">Sugestões da época</h2>
        <p className="mb-3 text-sm text-neutral">
          Na Home, lembrar o que você viveu bem nesta época em anos
          passados. Você escolhe: pelo mês ou pelo dia.
        </p>
        <div className="flex gap-2" role="group" aria-label="Sugestões da época ligadas ou desligadas">
          {([
            [true, "Ligadas"],
            [false, "Desligadas"],
          ] as const).map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={seasonalOn === value}
              onClick={() => {
                setSeasonalOn(value);
                setSeasonalEnabled(value);
              }}
              className={`min-h-11 flex-1 rounded-xl px-4 text-sm ${
                seasonalOn === value
                  ? "bg-primary font-semibold text-white"
                  : "border border-neutral/75 bg-surface text-text"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {seasonalOn && (
          <div className="mt-2 flex gap-2" role="group" aria-label="Granularidade das sugestões da época">
            {([
              ["month", "Por mês"],
              ["day", "Por dia"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={granularity === value}
                onClick={() => {
                  setGranularity(value);
                  setSeasonalGranularity(value);
                }}
                className={`min-h-11 flex-1 rounded-xl px-4 text-sm ${
                  granularity === value
                    ? "bg-primary font-semibold text-white"
                    : "border border-neutral/75 bg-surface text-text"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </section>
      <section>
        <h2 className="font-display text-sm text-neutral uppercase tracking-wide mb-2">Acesso para agentes</h2>
        <p className="mb-3 text-sm text-neutral">
          Um token para um agente ler sua enciclopédia, sem escrever nada.
          Sem prazo de expiração, até 60 consultas por minuto, e pode ser
          revogado quando quiser.
        </p>
        {newToken && (
          <div role="status" className="mb-3 flex flex-col gap-2 rounded-xl bg-surface px-4 py-3">
            <p className="text-sm text-text">
              Guarde agora: este token só aparece esta vez.
            </p>
            <code className="break-all rounded-lg bg-background px-3 py-2 text-xs text-text">{newToken}</code>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(newToken).catch(() => undefined);
                setCopied(true);
              }}
              className="inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-primary px-4 text-sm font-medium text-white"
            >
              <Copy size={15} aria-hidden="true" /> {copied ? "Copiado" : "Copiar token"}
            </button>
          </div>
        )}
        <div className="mb-3 flex gap-2">
          <input
            aria-label="Nome do token de agente"
            value={tokenName}
            onChange={(e) => setTokenName(e.target.value)}
            placeholder="Nome, ex.: Labubu"
            className="min-h-11 flex-1 rounded-xl border border-neutral/75 bg-surface px-4 text-sm text-text placeholder:text-neutral"
          />
          <button
            type="button"
            disabled={createApiToken.isPending}
            onClick={() =>
              createApiToken.mutate(tokenName.trim() || "Agente", {
                onSuccess: (created) => {
                  setNewToken(created.token);
                  setCopied(false);
                  setTokenName("");
                },
              })
            }
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-white disabled:opacity-60"
          >
            <KeyRound size={15} aria-hidden="true" />
            {createApiToken.isPending ? "Gerando…" : "Gerar token"}
          </button>
        </div>
        <ul className="flex flex-col gap-1">
          {(apiTokens ?? []).map((t) => {
            const expired = t.expiresAt ? new Date(t.expiresAt) < new Date() : false;
            const status = t.revokedAt ? "revogado" : expired ? "expirado" : "ativo";
            return (
              <li key={t.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate text-text">
                    {t.name} <span className="text-neutral">({t.prefix}…)</span>
                  </p>
                  <p className="text-xs text-neutral">
                    {status} · leitura ·{" "}
                    {t.revokedAt
                      ? `revogado em ${new Date(t.revokedAt).toLocaleDateString("pt-BR")}`
                      : t.expiresAt
                        ? `vale até ${new Date(t.expiresAt).toLocaleDateString("pt-BR")}`
                        : "sem expiração"}
                    {" · "}
                    {t.lastUsedAt
                      ? `último uso em ${new Date(t.lastUsedAt).toLocaleString("pt-BR")}`
                      : "nunca usado"}
                  </p>
                </div>
                {!t.revokedAt && !expired && (
                  <button
                    type="button"
                    disabled={revokeApiToken.isPending}
                    onClick={() => revokeApiToken.mutate(t.id)}
                    className="min-h-11 shrink-0 rounded-full border border-destructive px-4 text-sm font-medium text-destructive disabled:opacity-60"
                  >
                    Revogar
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h2 className="font-display text-sm text-neutral uppercase tracking-wide mb-2">Segurança</h2>
        <button
          onClick={handleRegisterPasskey}
          disabled={registeringPasskey}
          className="inline-flex items-center gap-2 rounded-xl bg-surface px-4 py-3 text-sm text-primary-accent font-medium disabled:opacity-60"
        >
          {registeringPasskey && <Spinner />}
          {registeringPasskey ? "Ativando passkey..." : "Ativar passkey neste dispositivo"}
        </button>
        {passkeyNotice && (
          <div
            role={passkeyNotice.kind === "error" ? "alert" : "status"}
            className="mt-3 flex items-start gap-3 rounded-xl bg-surface px-4 py-3 text-sm text-text"
          >
            {passkeyNotice.kind === "error" ? (
              <AlertCircle size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-destructive" />
            ) : (
              <CheckCircle2 size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary-accent" />
            )}
            <p className="flex-1">{passkeyNotice.text}</p>
            <button
              type="button"
              onClick={() => setPasskeyNotice(null)}
              aria-label="Fechar aviso da passkey"
              className="-mr-2 -mt-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-neutral active:scale-[0.98]"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </section>
      <section>
        <h2 className="font-display text-sm text-neutral uppercase tracking-wide mb-2">Aparência</h2>
        {mounted && (
          <div className="flex gap-2">
            {[
              { key: "light", label: "Claro", icon: Sun },
              { key: "dark", label: "Escuro", icon: Moon },
              { key: "system", label: "Sistema", icon: Monitor },
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                aria-pressed={theme === key}
                onClick={() => setTheme(key)}
                className={`min-h-11 flex-1 flex flex-col items-center justify-center gap-1 rounded-xl py-3 text-xs ${
                  theme === key ? "bg-primary text-white" : "bg-surface text-text border border-neutral/75"
                }`}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        )}
      </section>
      <button
        onClick={handleSignOut}
        disabled={signingOut}
        className="flex items-center justify-center gap-2 rounded-xl border border-destructive text-destructive py-3 text-sm font-medium disabled:opacity-60"
      >
        {signingOut ? <Spinner /> : <LogOut size={16} aria-hidden="true" />}
        {signingOut ? "Saindo..." : "Sair"}
      </button>
      {confirmRemovePhoto && (
        <Dialog
          label="Excluir foto de perfil?"
          onClose={() => setConfirmRemovePhoto(false)}
          backdropClassName="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          panelClassName="w-full max-w-sm rounded-xl bg-background p-4 shadow-md max-h-[90vh] overflow-y-auto"
        >
          <h2 className="mb-1 font-medium text-text">Excluir foto de perfil?</h2>
          <p className="mb-4 text-sm text-neutral">
            Sua foto sai do perfil e das suas experiências. Você pode adicionar outra quando quiser.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmRemovePhoto(false)}
              className="min-h-11 rounded-full px-4 text-sm text-text active:scale-[0.98]"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={removeAvatar.isPending}
              onClick={() =>
                removeAvatar.mutate(undefined, { onSuccess: () => setConfirmRemovePhoto(false) })
              }
              className="min-h-11 rounded-full bg-destructive-bg px-4 text-sm font-medium text-white active:scale-[0.98] disabled:opacity-60"
            >
              {removeAvatar.isPending ? "Excluindo…" : "Excluir foto"}
            </button>
          </div>
        </Dialog>
      )}
    </main>
  );
}