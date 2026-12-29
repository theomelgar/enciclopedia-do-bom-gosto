"use client";

import { useState } from "react";
import { QuickAddSheet } from "@/components/quick-add/QuickAddSheet";
import { NearbySheet } from "@/components/NearbySheet";
import { BottomBar } from "./BottomBar";
import { ProfileAvatarLink } from "./ProfileAvatarLink";
import Link from "next/link";
import { Sidebar } from "./Sidebar";
import { usePathname } from "next/navigation";
import { Home } from "lucide-react";

// UX_GUIDELINES.md v3 §Layout Desktop — max-w centralizado, aplicado 1x aqui, nunca ad-hoc por página.
const DETAIL_ROUTES = [/^\/recomendacoes\/[^/]+$/, /^\/locais\/[^/]+$/, /^\/colecao\/[^/]+$/];

function resolveMaxWidth(pathname: string): string {
  return DETAIL_ROUTES.some((re) => re.test(pathname)) ? "md:max-w-3xl" : "md:max-w-5xl";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [nearbyOpen, setNearbyOpen] = useState(false);
  const pathname = usePathname();
  const maxWidthClass = resolveMaxWidth(pathname);

  return (
    <div className="md:flex">
      <Sidebar onAddClick={() => setQuickAddOpen(true)} onNearbyClick={() => setNearbyOpen(true)} />

      {/* padding compensa a BottomBar fixa (mobile) — some no desktop, onde a Sidebar já reserva espaço.
          84px = barra de 60px + protrusão do "+" elevado (~18px) + folga; é o
          AppShell quem reserva esse espaço, nunca padding ad-hoc por página. */}
      <div className="flex-1 min-w-0 pb-[calc(84px+env(safe-area-inset-bottom))] md:pb-0">
        {/* Chrome superior mobile: marca à esquerda, avatar do Perfil à
            direita (decisão de Theo em 2026-12-29). Persistente em todas as
            telas do app para o Perfil não sumir fora da Home; no desktop a
            Sidebar já cumpre esse papel. */}
        <header
          className="md:hidden sticky top-0 z-30 flex items-center justify-between border-b border-neutral/20 bg-background/95 px-4 backdrop-blur"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
        >
          {/* Feedback de teste de Theo (2026-12-29): a marca já levava à
              Home, mas não parecia tocável. Affordance discreta e sempre
              presente no estado normal — pílula de superfície com borda
              neutral/75 (≥3:1 nos dois temas), sem sombra, e ícone lucide
              Home como experimento autorizado por Theo ("pode ficar livre
              para experimentar"): o ícone diz "isto leva ao início" sem
              virar botão chamativo. Na Home, a borda em primary-accent
              marca o estado ativo um pouco mais. Alvo de 44px e foco
              visível global. */}
          <Link
            href="/home"
            aria-label="Enciclopédia do Bom Gosto — início"
            aria-current={pathname === "/home" ? "page" : undefined}
            className={`flex min-h-11 items-center gap-2 rounded-full border bg-surface px-3.5 py-2 font-display text-[15px] leading-tight text-primary-accent transition-transform active:scale-[0.97] ${
              pathname === "/home" ? "border-primary-accent" : "border-neutral/75"
            }`}
          >
            <Home size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0" />
            Enciclopédia do Bom Gosto
          </Link>
          <ProfileAvatarLink />
        </header>
        <div className={`${maxWidthClass} md:mx-auto`}>{children}</div>
      </div>

      <BottomBar onAddClick={() => setQuickAddOpen(true)} onNearbyClick={() => setNearbyOpen(true)} />

      {quickAddOpen && <QuickAddSheet onClose={() => setQuickAddOpen(false)} />}
      {nearbyOpen && <NearbySheet onClose={() => setNearbyOpen(false)} />}
    </div>
  );
}