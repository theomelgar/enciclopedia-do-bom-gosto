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
// Feedback de teste de Theo (2026-12-29): o avatar precisava parecer botão
// sempre, no estado normal — não só quando o Perfil já está selecionado.
// Affordance discreta: círculo visual de 44px com fundo de superfície e
// borda fina neutral/75 (≥3:1 contra o fundo nos dois temas); o estado
// ativo continua mais marcado, com borda mais grossa em primary-accent.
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
        className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-surface text-xs font-medium text-primary-accent ${
          active ? "border-2 border-primary-accent" : "border border-neutral/75"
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
