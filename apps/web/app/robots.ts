import type { MetadataRoute } from "next";

// Espaço privado, somente por convite: não há conteúdo público para indexar.
// Disallow genérico, sem enumerar rotas internas. Sem sitemap de propósito:
// ele só listaria rotas privadas. robots.txt é sinalização, não segurança —
// a proteção continua sendo a autenticação.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/" },
  };
}
