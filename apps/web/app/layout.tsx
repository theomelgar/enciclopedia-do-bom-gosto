import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

// Site privado, somente por convite: nada aqui expõe conteúdo da coleção.
// noindex/nofollow + robots.ts sinalizam a crawlers e agentes que não há
// conteúdo público para indexar (a segurança continua sendo a autenticação).
export const metadata: Metadata = {
  title: {
    default: "Enciclopédia do Bom Gosto",
    template: "%s · Enciclopédia do Bom Gosto",
  },
  description: "Sua memória compartilhada de recomendações.",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "Bom Gosto", statusBarStyle: "default" },
  robots: { index: false, follow: false },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
  openGraph: {
    title: "Enciclopédia do Bom Gosto",
    description: "Sua memória compartilhada de recomendações.",
    type: "website",
    locale: "pt_BR",
    images: ["/icons/icon-512.png"],
  },
};

export const viewport: Viewport = {
  viewportFit: "cover", // obrigatório p/ env(safe-area-inset-bottom) reportar valor real no iOS
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF6F1" },
    { media: "(prefers-color-scheme: dark)", color: "#1C1613" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body>
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:bg-surface focus:px-4 focus:py-3 focus:text-text"
        >
          Pular para o conteúdo
        </a>
        <ServiceWorkerRegister /><Providers>{children}</Providers>
      </body>
    </html>
  );
}
