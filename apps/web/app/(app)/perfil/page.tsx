"use client";

import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase-client";
import { useSpaceMembers } from "@/hooks/use-space-members";
import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { LogOut, Sun, Moon, Monitor } from "lucide-react";
import { RowsSkeleton, Spinner } from "@/components/Skeleton";
import { useMe } from "@/hooks/use-me";
import { useUploadAvatar } from "@/hooks/use-profile";
import { useAvatarUrl } from "@/hooks/use-avatar-url";

export default function PerfilPage() {
  const { data: members, isLoading } = useSpaceMembers();
  const router = useRouter();
  const { data: me } = useMe();
  const { data: avatar } = useAvatarUrl(!!me?.user.avatarUrl);
  const uploadAvatar = useUploadAvatar();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [registeringPasskey, setRegisteringPasskey] = useState(false);
  useEffect(() => setMounted(true), []);

  async function handleSignOut() {
    setSigningOut(true);
    await supabase.auth.signOut();
    router.replace("/login");
  }

  async function handleRegisterPasskey() {
    setRegisteringPasskey(true);
    const { data, error } = await supabase.auth.registerPasskey();
    setRegisteringPasskey(false);
    if (error) {
     alert("Não deu pra cadastrar: " + error.message);
     return;
    }
    alert(`Passkey "${data.friendly_name}" cadastrada!`);
  }

  return (
    <main id="conteudo" tabIndex={-1} className="min-h-screen p-4 flex flex-col gap-6 md:max-w-lg md:mx-auto md:pt-10">
      <header>
        <h1 className="font-display text-xl text-text">Perfil</h1>
      </header>
      <section className="flex items-center gap-4">
        <label
          aria-label="Trocar foto de perfil"
          className="relative h-16 w-16 rounded-full overflow-hidden bg-surface cursor-pointer shrink-0 focus-within:ring-2 focus-within:ring-primary-accent focus-within:ring-offset-2"
        >
          {avatar?.url ? (
            <img src={avatar.url} alt="" className="h-full w-full object-cover" />
          ) : (
            <span aria-hidden="true" className="flex h-full items-center justify-center text-xl">👤</span>
          )}
          {uploadAvatar.isPending && (
            <span role="status" aria-label="Enviando foto" className="absolute inset-0 flex items-center justify-center bg-black/60">
              <span aria-hidden="true" className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            </span>
          )}
          <input
            aria-label="Trocar foto de perfil"
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={uploadAvatar.isPending}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadAvatar.mutate(f); }}
          />
        </label>
        <div>
          <p className="text-text font-medium">{me?.user?.name}</p>
          <p className="text-neutral text-sm">{me?.user?.email}</p>
        </div>
      </section>
      <section>
        <h2 className="font-display text-sm text-neutral uppercase tracking-wide mb-2">Espaço</h2>
        {isLoading && <RowsSkeleton count={2} label="Carregando membros do espaço" />}
        <ul className="flex flex-col gap-1">
          {members?.map((m) => (
            <li key={m.id} className="flex items-center justify-between rounded-xl bg-surface px-3 py-3 text-sm">
                
              <div className="flex gap-2 items-center">
                <span aria-hidden="true" className="relative h-16 w-16 rounded-full overflow-hidden bg-surface shrink-0">
                 {m.user.avatarUrl ? (
                   <img src={m.user.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                   <span className="flex h-full items-center justify-center text-xl">👤</span>
                 )}
                 </span>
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
        <h2 className="font-display text-sm text-neutral uppercase tracking-wide mb-2">Segurança</h2>
        <button
          onClick={handleRegisterPasskey}
          disabled={registeringPasskey}
          className="inline-flex items-center gap-2 rounded-xl bg-surface px-4 py-3 text-sm text-primary-accent font-medium disabled:opacity-60"
        >
          {registeringPasskey && <Spinner />}
          {registeringPasskey ? "Ativando passkey..." : "Ativar passkey neste dispositivo"}
        </button>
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
    </main>
  );
}