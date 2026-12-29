"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin, Plus } from "lucide-react";
import { NAV_ITEMS, type NavItem } from "./nav-items";

export function BottomBar({ onAddClick, onNearbyClick }: { onAddClick: () => void; onNearbyClick: () => void }) {
  const pathname = usePathname();
  // Máximo de 5 alvos (UX_GUIDELINES §Navegação, Hick's Law): Início, Buscar,
  // "+" central, Coleções e Perto. O Perfil saiu da barra mobile em
  // 2026-12-29 (decisão de Theo) e vive no avatar do topo (AppShell).
  const left = NAV_ITEMS.filter((i) => i.key === "home" || i.key === "busca");
  const colecoes = NAV_ITEMS.find((i) => i.key === "colecoes")!;

  return (
    <nav
      aria-label="Navegação principal"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 flex items-center h-[60px] border-t border-neutral/20 bg-background/95 backdrop-blur"
      style={{ paddingBottom: "max(env(safe-area-inset-bottom), 8px)" }}
    >
      {left.map((item) => (
        <TabLink key={item.key} item={item} active={item.match(pathname)} />
      ))}

      <button
        aria-label="Adicionar recomendação"
        onClick={onAddClick}
        className="relative -top-5 h-14 w-14 shrink-0 rounded-full bg-primary text-white shadow-md flex items-center justify-center active:scale-[0.97] transition-transform"
      >
        <Plus size={26} strokeWidth={2.5} aria-hidden="true" />
      </button>

      <TabLink item={colecoes} active={colecoes.match(pathname)} />
      <button
        type="button"
        onClick={onNearbyClick}
        className="flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] text-neutral active:scale-[0.97] transition-transform"
      >
        <MapPin size={22} strokeWidth={1.75} aria-hidden="true" />
        <span>Perto</span>
      </button>
    </nav>
  );
}

function TabLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className="relative flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] active:scale-[0.97] transition-transform"
    >
      {/* Estado ativo inequívoco e não só por cor (feedback de Theo em
          2026-12-29 às 19:12: "não dá muita noção da onde que você está"):
          barrinha superior + ícone mais grosso + rótulo semibold, além do
          aria-current. Sem badge nem urgência. */}
      {active && <span aria-hidden="true" className="absolute top-0 h-0.5 w-8 rounded-full bg-primary-accent" />}
      <Icon aria-hidden="true" size={22} strokeWidth={active ? 2.25 : 1.75} className={active ? "text-primary-accent" : "text-neutral"} />
      <span className={active ? "font-semibold text-primary-accent" : "text-neutral"}>{item.label}</span>
    </Link>
  );
}