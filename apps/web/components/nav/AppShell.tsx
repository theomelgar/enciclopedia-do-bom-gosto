"use client";

import { useEffect, useRef, useState } from "react";
import { QuickAddSheet } from "@/components/quick-add/QuickAddSheet";
import { NearbySheet } from "@/components/NearbySheet";
import { BottomBar } from "./BottomBar";
import { ProfileAvatarLink } from "./ProfileAvatarLink";
import Link from "next/link";
import { Sidebar } from "./Sidebar";
import { usePathname } from "next/navigation";
import { QUICK_ADD_EVENT, type QuickAddRequest } from "@/lib/quick-add";
import { BrandMark } from "@/components/BrandMark";

// UX_GUIDELINES.md v3 §Layout Desktop — max-w centralizado, aplicado 1x aqui, nunca ad-hoc por página.
const DETAIL_ROUTES = [/^\/recomendacoes\/[^/]+$/, /^\/locais\/[^/]+$/, /^\/colecao\/[^/]+$/];

function resolveMaxWidth(pathname: string): string {
  return DETAIL_ROUTES.some((re) => re.test(pathname)) ? "md:max-w-3xl" : "md:max-w-5xl";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddRequest, setQuickAddRequest] = useState<QuickAddRequest>({});
  // Estados vazios úteis (Theo, 2026-12-29 às 19:45): qualquer tela pode
  // pedir o cadastro rápido já preenchido — busca sem resultado cria o
  // item na hora, coleção vazia cria já dentro dela.
  useEffect(() => {
    function onQuickAdd(e: Event) {
      setQuickAddRequest((e as CustomEvent<QuickAddRequest>).detail ?? {});
      setQuickAddOpen(true);
    }
    window.addEventListener(QUICK_ADD_EVENT, onQuickAdd);
    return () => window.removeEventListener(QUICK_ADD_EVENT, onQuickAdd);
  }, []);
  const [nearbyOpen, setNearbyOpen] = useState(false);
  const pathname = usePathname();
  const maxWidthClass = resolveMaxWidth(pathname);

  // Feedback de teste de Theo (2026-12-29 às 19:12): o chrome superior fixo
  // ocupando "um espaço eterno lá em cima" fazia a pessoa se perder, sem
  // noção de onde está. O topo mobile agora se recolhe ao rolar para baixo
  // (o conteúdo e o contexto da tela atual dominam) e volta ao primeiro
  // gesto de rolar para cima — caminho claro de volta à marca e ao Perfil
  // sem criar um sexto destino na barra inferior (Hick ≤ 5). Justificativa
  // de Theo às 19:14: o celular já tem os botões do sistema embaixo, mais a
  // barra do navegador e a URL em cima; somar uma NavBar fixa do app reduz
  // demais o espaço útil de tela — o topo não pode consumir altura
  // permanente. A translação não move o conteúdo (sem salto de layout):
  // o espaço do header fica no fluxo, no topo do documento. Perto do topo
  // da página ele está sempre visível. A transição respeita
  // prefers-reduced-motion (globals.css zera durações).
  const [topHidden, setTopHidden] = useState(false);
  const lastScrollY = useRef(0);
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    setTopHidden(pathname === "/home" && window.scrollY <= 244);
    lastScrollY.current = window.scrollY;
  }, [pathname]);
  useEffect(() => {
    function onScroll() {
      const y = window.scrollY;
      const delta = y - lastScrollY.current;
      // Nunca esconder com o foco de teclado dentro do topo: o foco
      // precisa continuar visível (acessibilidade de pessoa).
      const focusInside = headerRef.current?.contains(document.activeElement);
      // Na Home mobile o topo é a capa no fluxo da página: o cabeçalho
      // compacto só aparece depois de passar a capa, ao rolar para cima.
      const onHome = window.location.pathname === "/home";
      if (focusInside || (!onHome && y < 64)) setTopHidden(false);
      else if (onHome && y <= 244) setTopHidden(true);
      else if (delta > 8) setTopHidden(true);
      else if (delta < -8) setTopHidden(false);
      if (Math.abs(delta) > 8 || y < 64) lastScrollY.current = y;
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="md:flex">
      <Sidebar onAddClick={() => { setQuickAddRequest({}); setQuickAddOpen(true); }} onNearbyClick={() => setNearbyOpen(true)} />

      {/* padding compensa a BottomBar fixa (mobile) — some no desktop, onde a Sidebar já reserva espaço.
          84px = barra de 60px + protrusão do "+" elevado (~18px) + folga; é o
          AppShell quem reserva esse espaço, nunca padding ad-hoc por página. */}
      <div className="flex-1 min-w-0 pb-[calc(84px+env(safe-area-inset-bottom))] md:pb-0">
        {/* Chrome superior mobile: marca à esquerda, avatar do Perfil à
            direita (decisão de Theo em 2026-12-29). Respiro: px-5/py-2 e
            gap-4 entre título e bolinha (defeito de teste de Theo em
            2026-12-29 às 19:22: topo "muito grudada, encostando no ícone
            do perfil e no título"); safe-area no topo, sem aumentar
            altura permanente porque o topo recolhe ao rolar. Recolhe ao rolar para
            baixo e volta ao rolar para cima (feedback de Theo às 19:12:
            topo fixo eterno desorienta); no desktop a Sidebar já cumpre
            esse papel.
            Feedback de Theo em 2026-12-29 às 20:14, testando o PR #8:
            a NavBar estava "um pouquinho mais alto do que deveria...
            encostando aí no navegador" e "tem que dar um espaçamento
            do topo" — o paddingTop era só env(safe-area-inset-top),
            que no navegador vale 0 e anulava o respiro do py-2. Agora
            safe-area + 10px. E "deixar ele de uma cor um pouquinho
            ligeiramente diferente porque está muito difícil de
            identificar aqui é outra linha": fundo bg-surface (token,
            um passo do bg-background da página nos dois temas) em vez
            de bg-background, com a borda um pouco mais presente —
            faixa discreta, sem chamariz. Contraste do título
            text-primary-accent sobre surface: 8,35:1 no claro e
            4,62:1 no escuro (WCAG AA). */}
        <header
          ref={headerRef}
          onFocus={() => setTopHidden(false)}
          className={`md:hidden fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-4 border-b border-neutral/30 bg-[linear-gradient(120deg,rgb(var(--background))_0%,rgb(var(--surface))_45%,rgb(var(--primary-accent)/0.38)_100%)] px-5 py-2 backdrop-blur transition-transform duration-200 ${
            topHidden ? "-translate-y-full" : "translate-y-0"
          }`}
          style={{ paddingTop: "calc(env(safe-area-inset-top) + 10px)" }}
        >
          {/* Experimento da pílula com ícone de casinha REJEITADO por Theo
              em 2026-12-29 às 19:12–19:13 ("a pílula ficou horrível"; o
              conjunto casinha + escrito dentro da pílula ficou esquisito).
              Título limpo, só texto, sem ícone: clicável para a Home com
              affordance discreta — sublinhado fino e afastado, sem cara de
              botão chamativo (medida que Theo pediu: não muito destaque,
              só entender que é clicável). Alvo de 44px, foco visível
              global, aria-current na Home. */}
          {/* Theo em 2026-12-29 às 20:53: "deixa embaixo como está e
              só muda em cima mesmo". Às 20:59, veredito final após
              simulados: sem splash (no claro ele prejudicava a
              legibilidade), só degradê um pouco mais forte na faixa
              do topo, do fundo da página ao bordô via tokens, nos
              dois temas. Marca tipográfica à esquerda:
              "Enciclopédia do" pequeno em caixa alta espaçada,
              "Bom Gosto." grande em serifada (Fraunces, font-display)
              com os três Os e o ponto na mesma cor
              (text-primary-accent: bordô no claro, rosa bordô no
              escuro). Sem pílula nem ícone solto; clicável para
              Home, alvo ≥44px, foco visível global. */}
          <Link
            href="/home"
            aria-label="Enciclopédia do Bom Gosto — início"
            aria-current={pathname === "/home" ? "page" : undefined}
            className="flex min-h-11 min-w-0 items-center py-1 pr-2 active:opacity-70"
          >
            <BrandMark variant="header" />
          </Link>
          <ProfileAvatarLink />
        </header>
        {pathname === "/home" ? (
          /* Capa de livro da Home mobile (especificação de Theo,
             2026-12-30): no fluxo da página, rola junto; passada a capa,
             rolar para cima mostra o cabeçalho compacto fixo, sem salto
             porque a capa reserva o próprio espaço. */
          <div className="md:hidden">
            <div className="relative mx-4 mt-[14px] h-[216px] rounded-[3px_10px_10px_3px] bg-cover shadow-[0_8px_14px_rgba(43,35,32,0.22)]">
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-[18px] rounded-l-[3px]"
                style={{
                  background:
                    "linear-gradient(90deg, rgba(0,0,0,0.32), rgba(0,0,0,0.08) 70%, rgba(255,255,255,0.14) 85%, rgba(0,0,0,0.12))",
                }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[10px] left-[28px] right-[10px] top-[10px] border border-cover-text/40"
              />
              <div className="absolute right-4 top-4 z-10">
                <ProfileAvatarLink />
              </div>
              <Link
                href="/home"
                aria-label="Enciclopédia do Bom Gosto — início"
                aria-current="page"
                className="flex h-full items-center justify-center px-12 active:opacity-80"
              >
                <BrandMark variant="cover" />
              </Link>
            </div>
            <div
              aria-hidden="true"
              className="mx-4 h-[7px]"
              style={{
                marginLeft: "calc(1rem + 4px)",
                marginRight: "calc(1rem + 6px)",
                background:
                  "repeating-linear-gradient(180deg, rgb(var(--cover-edge)) 0 2px, rgba(0,0,0,0.18) 2px 3px)",
              }}
            />
          </div>
        ) : (
          <div aria-hidden="true" className="md:hidden" style={{ height: "calc(env(safe-area-inset-top) + 67px)" }} />
        )}
        <div className={`${maxWidthClass} md:mx-auto`}>{children}</div>
      </div>

      <BottomBar onAddClick={() => { setQuickAddRequest({}); setQuickAddOpen(true); }} onNearbyClick={() => setNearbyOpen(true)} />

      {quickAddOpen && (
        <QuickAddSheet
          onClose={() => setQuickAddOpen(false)}
          initialName={quickAddRequest.initialName}
          collectionId={quickAddRequest.collectionId}
        />
      )}
      {nearbyOpen && <NearbySheet onClose={() => setNearbyOpen(false)} />}
    </div>
  );
}