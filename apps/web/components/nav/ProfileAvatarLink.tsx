"use client";

import { useState } from "react";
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
// Precisão dele às 19:13: "quando você clica no perfil ele fica com bordô
// no contorno" — o contorno bordô é o estado ativo/selecionado, e o pedido
// desde o início é a bolinha já existir como área de clique ANTES de
// clicar. Ou seja: estado normal lê como botão por si só, com círculo
// visual de 44px, fundo da página (a faixa do topo é surface desde o
// PR #9; bolinha surface sobre surface sumia — Theo, 2026-12-29 às
// 20:40, ícone/texto ainda ruins) e contorno discreto neutro
// (neutral/75, ≥3:1 contra o fundo nos dois temas); o bordô
// (primary-accent, borda mais grossa) é só reforço do estado ativo, nunca
// a única affordance.
export function ProfileAvatarLink() {
  const pathname = usePathname();
  const { data: me } = useMe();
  const { data: avatar } = useAvatarUrl(!!me?.user.avatarUrl);
  const active = pathname.startsWith("/perfil");
  const label = initials(me?.user.name);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  return (
    <Link
      href="/perfil"
      aria-label="Perfil"
      aria-current={active ? "page" : undefined}
      className="flex h-11 w-11 items-center justify-center rounded-full active:scale-[0.97] transition-transform"
    >
      <span
        className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-background text-sm font-semibold tracking-wide text-primary-accent ${
          // Sugestão de Theo (2026-12-29 às 19:13, "não sei"): contorno
          // normal um pouquinho mais grosso para dar a ideia de que dá
          // para clicar — 2px neutro (era 1px), ainda discreto; ativo em
          // bordô com 3px, distinguível do normal também pela espessura.
          active ? "border-[3px] border-primary-accent" : "border-2 border-neutral/75"
        }`}
      >
        {avatar?.url && failedUrl !== avatar.url ? (
          <img src={avatar.url} alt={me?.user.name ? `Foto de perfil de ${me.user.name}` : "Foto de perfil"} onError={() => setFailedUrl(avatar.url)} className="h-full w-full object-cover" />
        ) : label ? (
          <span aria-hidden="true">{label}</span>
        ) : (
          <User size={18} strokeWidth={1.75} aria-hidden="true" />
        )}
      </span>
    </Link>
  );
}
