import { ICON_ASSETS } from "@/lib/icon-assets";

// Serve os PNGs de ícone anexados por Theo (2026-12-30) nos caminhos
// /icons/*.png que manifesto, layout e service worker apontam.
export function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  return params.then(({ name }) => {
    const base64 = ICON_ASSETS[name];
    if (!base64) return new Response("Not found", { status: 404 });
    return new Response(Buffer.from(base64, "base64"), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  });
}
