"use client";

import { useState } from "react";
import { User } from "lucide-react";
import { Lightbox } from "@/components/Lightbox";

// Foto de perfil clicável (pedido de Theo em 2026-12-29 às 19:19): ver a
// própria foto e a das outras pessoas clicando, como ao clicar numa
// recomendação — visualização ampliada no Lightbox acessível já existente.
// Clicar na foto NUNCA cai direto em edição/troca; editar é botão explícito
// e nomeado, fora daqui. Sem foto, é só o ícone, sem ação.
export function AvatarPhoto({
  url,
  name,
  sizeClassName = "h-10 w-10",
  iconSize = 18,
}: {
  url: string | null | undefined;
  name: string;
  sizeClassName?: string;
  iconSize?: number;
}) {
  const [open, setOpen] = useState(false);
  // URL que falhou ao carregar (assinatura vencida, arquivo removido ou
  // path cru vazado pela API) cai para iniciais/ícone — nunca imagem
  // quebrada (Theo, 2026-12-29 às 20:39). Guardar a URL que falhou, e
  // não um booleano, faz uma URL nova voltar a ser tentada.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  if (!url || failedUrl === url) {
    return (
      <span
        aria-hidden="true"
        className={`${sizeClassName} flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface ring-1 ring-neutral/20`}
      >
        {initials ? (
          <span className="text-xs font-semibold text-neutral">{initials}</span>
        ) : (
          <User size={iconSize} aria-hidden="true" className="text-neutral" />
        )}
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Ver foto de perfil de ${name} ampliada`}
        className="flex min-h-11 min-w-11 shrink-0 items-center justify-center active:scale-[0.97] transition-transform"
      >
        <span className={`${sizeClassName} block overflow-hidden rounded-full bg-surface ring-1 ring-neutral/20`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={`Foto de perfil de ${name}`} onError={() => setFailedUrl(url)} className="h-full w-full object-cover" />
        </span>
      </button>
      {open && (
        <Lightbox url={url} alt={`Foto de perfil de ${name}`} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
