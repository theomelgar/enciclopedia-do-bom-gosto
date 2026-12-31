"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin, Plus } from "lucide-react";
import { NAV_ITEMS } from "./nav-items";
import { BrandMark } from "@/components/BrandMark";

export function Sidebar({ onAddClick, onNearbyClick }: { onAddClick: () => void; onNearbyClick: () => void }) {
  const pathname = usePathname();
  const navItems = NAV_ITEMS.filter((i) => i.key !== "perfil");
  const perfil = NAV_ITEMS.find((i) => i.key === "perfil")!;

  return (
    <aside className="hidden md:flex md:flex-col w-60 shrink-0 h-screen sticky top-0 border-r border-neutral/20 bg-background px-4 py-6">
      <Link href="/home" aria-label="Enciclopédia do Bom Gosto — início" className="mb-6 px-2">
        <BrandMark variant="sidebar" />
      </Link>

      <button
        onClick={onAddClick}
        className="flex items-center gap-2 rounded-xl bg-primary text-white px-4 py-3 mb-6 text-sm font-medium"
      >
        <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
        Nova recomendação
      </button>

      <nav className="flex flex-col gap-1" aria-label="Navegação principal">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.match(pathname);
          return (
            <Link
               key={item.key}
               href={item.href}
               aria-current={active ? "page" : undefined}
               className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm min-h-11 ${
               active ? "bg-surface text-primary-accent font-medium" : "text-text hover:bg-surface/60"
              }`}
            >
              <Icon size={19} aria-hidden="true" strokeWidth={active ? 2.25 : 1.75} />
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onNearbyClick}
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-text transition hover:bg-surface/60 active:scale-[0.99]"
        >
          <MapPin size={19} aria-hidden="true" strokeWidth={1.75} className="text-neutral" />
          Perto de mim
        </button>
      </nav>

      <div className="flex-1" />

      <div className="border-t border-neutral/20 pt-3">
        <Link
          href={perfil.href}
          aria-current={perfil.match(pathname) ? "page" : undefined}
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm min-h-11 ${
            perfil.match(pathname) ? "bg-surface text-primary-accent font-medium" : "text-text hover:bg-surface/60"
          }`}
        >
          <perfil.icon size={19} aria-hidden="true" strokeWidth={perfil.match(pathname) ? 2.25 : 1.75} />
          {perfil.label}
        </Link>
      </div>
    </aside>
  );
}