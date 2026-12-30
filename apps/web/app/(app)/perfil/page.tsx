"use client";

import { signOutAndClearSession, supabase } from "@/lib/supabase-client";
import { useSpaceMembers } from "@/hooks/use-space-members";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTheme } from "next-themes";
import { LogOut, Sun, Moon, Monitor, Pencil, Plus, Trash2, User, KeyRound, Copy, CheckCircle2, AlertCircle, X, type LucideIcon } from "lucide-react";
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

// Hierarquia da tela: título da página > nome da pessoa > título de seção > corpo.
// Fio fino + Fraunces separam as seções como verbetes, sem caixas aninhadas.
function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="border-t border-neutral/25 pt-5">
      <h2 className="font-display text-lg text-text">{title}</h2>
      {description && <p className="mt-1 text-sm text-neutral">{description}</p>}
      <div className="mt-3 flex flex-col gap-2">{children}</div>
    </section>
  );
}

// Um único padrão para toda escolha "um entre poucos" (Gestalt: similaridade).
function Segmented<T extends string | boolean>({ label, value, options, onChange }: {
  label: string;
  value: T | undefined;
  options: ReadonlyArray<{ value: T; label: string; icon?: LucideIcon }>;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-full border border-neutral/75 bg-surface p-1">
      {options.map(({ value: option, label: text, icon: Icon }) => (
        <button
          key={String(option)}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
          className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full px-3 text-sm active:scale-[0.98] ${
            value === option ? "bg-primary font-semibold text-white" : "text-text"
          }`}
        >
          {Icon && <Icon size={16} aria-hidden="true" />}
          {text}
        </button>
      ))}
    </div>
  );
}

export default function PerfilPage() {
  const { data: members, isLoading } = useSpaceMembers();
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
  const [tokenToRevoke, setTokenToRevoke] = useState<{ id: string; name: string } | null>(null);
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
    await signOutAndClearSession();
    // Recarrega de verdade para descartar o estado em memória (cache da
    // migração e cache de dados). Navegar sem recarregar mantinha a
    // sessão antiga viva na memória e gerava loop /login <-> /home
    // (Theo, 2026-12-30, na PWA instalada).
    window.location.replace("/login");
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
    <main id="conteudo" tabIndex={-1} className="min-h-screen p-4 flex flex-col gap-7 md:max-w-lg md:mx-auto md:pt-10">
      <header>
        <h1 className="font-display text-3xl text-text">Perfil</h1>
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

      <section aria-label="Sua conta" className="flex items-center gap-4">
        {/* Clicar na foto amplia (Lightbox); trocar é só pelo botão
            explícito "Editar foto" — pedido de Theo em 2026-12-29 às
            19:19. Antes, clicar na foto caía direto na troca. */}
        <div className="relative shrink-0">
          {avatar?.url ? (
            <AvatarPhoto url={avatar.url} name={me?.user?.name ?? "você"} sizeClassName="h-20 w-20" iconSize={32} />
          ) : (
            // Sem foto: clicar no círculo é adicionar (estados definidos
            // por Theo em 2026-12-29 às 19:22).
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={uploadAvatar.isPending}
              aria-label="Adicionar foto de perfil"
              className="flex h-20 w-20 items-center justify-center rounded-full bg-surface ring-1 ring-neutral/20 active:scale-[0.97] transition-transform disabled:opacity-60"
            >
              <User size={32} aria-hidden="true" className="text-neutral" />
            </button>
          )}
          {uploadAvatar.isPending && (
            <span role="status" aria-label="Enviando foto" className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60">
              <span aria-hidden="true" className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl leading-tight text-text break-words">{me?.user?.name}</p>
          <p className="truncate text-sm text-neutral">{me?.user?.email}</p>
          <div className="mt-2 flex flex-wrap gap-1">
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
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm text-destructive active:scale-[0.98] disabled:opacity-60"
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

      <Section title="Espaço e membros">
        {isLoading && <RowsSkeleton count={2} label="Carregando membros do espaço" />}
        {!!members?.length && (
          <ul className="divide-y divide-neutral/20 rounded-xl bg-surface px-3">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-3 text-sm">
                <AvatarPhoto url={m.user.avatarUrl} name={m.user.name} sizeClassName="h-10 w-10" iconSize={20} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-text">{m.user.name}</p>
                  <p className="truncate text-xs text-neutral">{m.user.email}</p>
                </div>
                {m.role === "OWNER" && (
                  <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-xs text-neutral">Dono</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="Sugestões da época"
        description="Na Home, lembrar o que você viveu bem nesta época em anos passados. Você escolhe: pelo mês ou pelo dia."
      >
        <Segmented
          label="Sugestões da época ligadas ou desligadas"
          value={seasonalOn}
          options={[{ value: true, label: "Ligadas" }, { value: false, label: "Desligadas" }]}
          onChange={(value) => { setSeasonalOn(value); setSeasonalEnabled(value); }}
        />
        {seasonalOn && (
          <Segmented<SeasonalGranularity>
            label="Granularidade das sugestões da época"
            value={granularity}
            options={[{ value: "month", label: "Por mês" }, { value: "day", label: "Por dia" }]}
            onChange={(value) => { setGranularity(value); setSeasonalGranularity(value); }}
          />
        )}
      </Section>

      <Section
        title="Acesso para agentes"
        description="Um token para um agente ler sua enciclopédia, sem escrever nada. Sem prazo de expiração, até 60 consultas por minuto, e pode ser revogado quando quiser."
      >
        {newToken && (
          <div role="status" className="flex flex-col gap-2 rounded-xl border border-primary-accent bg-surface p-3">
            <p className="text-sm font-medium text-text">Guarde agora: este token só aparece esta vez.</p>
            <code className="break-all rounded-lg bg-background px-3 py-2 text-xs text-text">{newToken}</code>
            <button
              type="button"
              onClick={async () => {
                // Só diz "Copiado" se a cópia deu certo: o token não volta a aparecer.
                await navigator.clipboard.writeText(newToken).then(() => setCopied(true), () => undefined);
              }}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-white active:scale-[0.98]"
            >
              <Copy size={15} aria-hidden="true" /> {copied ? "Copiado" : "Copiar token"}
            </button>
          </div>
        )}
        <div className="flex gap-2">
          <input
            aria-label="Nome do token de agente"
            value={tokenName}
            onChange={(e) => setTokenName(e.target.value)}
            placeholder="Nome, ex.: Labubu"
            className="min-h-11 min-w-0 flex-1 rounded-full border border-neutral/75 bg-surface px-4 text-sm text-text placeholder:text-neutral"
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
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-neutral/75 bg-surface px-4 text-sm font-medium text-primary-accent active:scale-[0.98] disabled:opacity-60"
          >
            <KeyRound size={15} aria-hidden="true" />
            {createApiToken.isPending ? "Gerando…" : "Gerar token"}
          </button>
        </div>
        {!!apiTokens?.length && (
          <ul className="divide-y divide-neutral/20 rounded-xl bg-surface px-3">
            {apiTokens.map((t) => {
              const expired = t.expiresAt ? new Date(t.expiresAt) < new Date() : false;
              const status = t.revokedAt ? "revogado" : expired ? "expirado" : "ativo";
              return (
                <li key={t.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-text">
                      {t.name} <span className="font-normal text-neutral">({t.prefix}…)</span>
                    </p>
                    <p className="text-xs text-neutral">
                      {status} · leitura ·{" "}
                      {t.revokedAt
                        ? `revogado em ${new Date(t.revokedAt).toLocaleDateString("pt-BR")}`
                        : t.expiresAt
                          ? `vale até ${new Date(t.expiresAt).toLocaleDateString("pt-BR")}`
                          : "sem expiração"}
                    </p>
                    <p className="text-xs text-neutral">
                      {t.lastUsedAt
                        ? `último uso em ${new Date(t.lastUsedAt).toLocaleString("pt-BR")}`
                        : "nunca usado"}
                    </p>
                  </div>
                  {!t.revokedAt && !expired && (
                    <button
                      type="button"
                      disabled={revokeApiToken.isPending}
                      onClick={() => setTokenToRevoke({ id: t.id, name: t.name })}
                      className="min-h-11 shrink-0 rounded-full px-3 text-sm font-medium text-destructive active:scale-[0.98] disabled:opacity-60"
                    >
                      Revogar
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <Section title="Segurança">
        <button
          type="button"
          onClick={handleRegisterPasskey}
          disabled={registeringPasskey}
          className="flex min-h-11 items-center gap-3 rounded-xl bg-surface px-4 py-3 text-left text-sm font-medium text-primary-accent active:scale-[0.98] disabled:opacity-60"
        >
          {registeringPasskey ? <Spinner /> : <KeyRound size={18} aria-hidden="true" />}
          {registeringPasskey ? "Ativando passkey..." : "Ativar passkey neste dispositivo"}
        </button>
        {passkeyNotice && (
          <div
            role={passkeyNotice.kind === "error" ? "alert" : "status"}
            className="flex items-start gap-3 rounded-xl bg-surface px-4 py-3 text-sm text-text"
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
      </Section>

      <Section title="Aparência">
        <div className="min-h-[3.25rem]">
          {mounted && (
            <Segmented
              label="Tema"
              value={theme}
              options={[
                { value: "light", label: "Claro", icon: Sun },
                { value: "dark", label: "Escuro", icon: Moon },
                { value: "system", label: "Sistema", icon: Monitor },
              ]}
              onChange={setTheme}
            />
          )}
        </div>
      </Section>

      {/* Sair é reversível: tom neutro, para o vermelho ficar só no que se perde. */}
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-neutral/75 py-3 text-sm font-medium text-text active:scale-[0.98] disabled:opacity-60"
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
          <h2 className="mb-1 font-display text-lg text-text">Excluir foto de perfil?</h2>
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
      {tokenToRevoke && (
        <Dialog
          label="Revogar token?"
          onClose={() => setTokenToRevoke(null)}
          backdropClassName="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          panelClassName="w-full max-w-sm rounded-xl bg-background p-4 shadow-md max-h-[90vh] overflow-y-auto"
        >
          <h2 className="mb-1 font-display text-lg text-text">Revogar token?</h2>
          <p className="mb-4 text-sm text-neutral">
            O agente que usa &quot;{tokenToRevoke.name}&quot; perde o acesso. Não dá pra desfazer.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTokenToRevoke(null)}
              className="min-h-11 rounded-full px-4 text-sm text-text active:scale-[0.98]"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={revokeApiToken.isPending}
              onClick={() => revokeApiToken.mutate(tokenToRevoke.id, { onSuccess: () => setTokenToRevoke(null) })}
              className="min-h-11 rounded-full bg-destructive-bg px-4 text-sm font-medium text-white active:scale-[0.98] disabled:opacity-60"
            >
              {revokeApiToken.isPending ? "Revogando…" : "Revogar token"}
            </button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
