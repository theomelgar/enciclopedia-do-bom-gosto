import { Home, Search, LayoutGrid, User, type LucideIcon } from "lucide-react";

export interface NavItem {
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
  match: (pathname: string) => boolean;
}

// Ordem fixa: [Início, Buscar, Coleções, Perfil]. A BottomBar mobile usa
// Início/Buscar + "+" central + Coleções/Perto (5 alvos); o Perfil fica no
// avatar do topo no mobile e no rodapé da Sidebar no desktop.
export const NAV_ITEMS: NavItem[] = [
  { key: "home", label: "Início", href: "/home", icon: Home, match: (p) => p === "/home" || p.startsWith("/retrospectiva") },
  { key: "busca", label: "Buscar", href: "/busca", icon: Search, match: (p) => p.startsWith("/busca") },
  {
    key: "colecoes",
    label: "Coleções",
    href: "/colecoes",
    icon: LayoutGrid,
    match: (p) => p.startsWith("/colecoes") || p.startsWith("/colecao/"),
  },
  { key: "perfil", label: "Perfil", href: "/perfil", icon: User, match: (p) => p.startsWith("/perfil") },
];