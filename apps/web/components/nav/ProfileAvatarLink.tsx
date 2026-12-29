"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { User } from "lucide-react";
import { useMe } from "@/hooks/use-me";
import { useAvatarUrl } from "@/hooks/use-avatar-url";

function initials(name: string | undefined): string | null {
  if (!name) return null;
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

// Acesso ao Perfil no mobile: avatar no canto superior direito do chrome
// persistente (AppShell), decisão de Theo em 2026-12-29 para a barra
// inferior voltar ao máximo de 5 alvos (UX_GUIDELINES §Navegação).
// Alvo de toque de 44px; foto se existir, senão iniciais ou ícone lucide.
export function ProfileAvatarLink() {
  const pathname = usePathname();
  const { data: me } = useMe();
  const { data: avatar } = useAvatarUrl(!!me?.user.avatarUrl);
  const active = pathname.startsWith("/perfil");
  const label = initials(me?.user.name);

  return (
    <Link
      href="/perfil"
      aria-label="Perfil"
      aria-current={active ? "page" : undefined}
      className="flex h-11 w-11 items-center justify-center rounded-full active:scale-[0.97] transition-transform"
    >
      <span
        className={`flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-surface text-xs font-medium text-primary-accent ${
          active ? "ring-2 ring-primary-accent" : "ring-1 ring-black/5"
        }`}
      >
        {avatar?.url ? (
          <img src={avatar.url} alt="" className="h-full w-full object-cover" />
        ) : label ? (
          <span aria-hidden="true">{label}</span>
        ) : (
          <User size={18} strokeWidth={1.75} aria-hidden="true" />
        )}
      </span>
    </Link>
  );
}
