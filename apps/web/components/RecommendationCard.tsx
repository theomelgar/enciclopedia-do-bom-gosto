"use client";

import Link from "next/link";
import { Spinner } from "@/components/Skeleton";
import { ImageIcon } from "lucide-react";

export interface RecommendationCardItem {
  id: string;
  name: string;
  status: string;
  verdict: string | null;
  rating?: string | number | null;
  category?: { name: string; icon: string | null } | null;
  photos: { url: string }[];
}

const VERDICT_LABEL: Record<string, string> = {
  RECOMMEND: "Recomendo",
  EMERGENCY_ONLY: "Só em emergência",
  NOT_RECOMMEND: "Não recomendo",
};

function formatRating(rating: string | number | null | undefined) {
  if (rating == null || rating === "") return null;
  const value = Number(rating);
  if (!Number.isFinite(value)) return null;
  return value.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

interface RecommendationCardProps {
  recommendation: RecommendationCardItem;
  // Preço do item neste local (Theo, 2026-12-29 às 19:53: "Pode ser."):
  // só a página do Place passa; nas outras telas o card segue
  // foto/nome/veredito, sem poluir.
  price?: string | number | null;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  navigating?: boolean;
}

export function RecommendationCard({
  recommendation,
  price,
  href,
  onClick,
  disabled = false,
  navigating = false,
}: RecommendationCardProps) {
  const photo = recommendation.photos[0]?.url;
  const wantToTry = recommendation.status === "WANT_TO_TRY";
  const rating = formatRating(recommendation.rating);
  const verdictLabel = recommendation.verdict ? VERDICT_LABEL[recommendation.verdict] : null;
  const verdictLine = wantToTry
    ? null
    : [rating ? `★ ${rating}` : null, verdictLabel].filter(Boolean).join(" · ");

  const content = (
    <>
      {photo ? (
        <img
          src={photo}
          alt={`Foto de ${recommendation.name}`}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        // Sem emoji na interface (Theo, 2026-12-29 às 19:53: tirar de
        // tudo): placeholder de item sem foto é ícone lucide.
        <div className="absolute inset-0 flex items-center justify-center bg-primary/15 pb-10">
          <ImageIcon aria-hidden="true" size={56} strokeWidth={1.25} className="text-primary-accent/70" />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/65 to-transparent" />
      {wantToTry && (
        <span aria-hidden="true" className="absolute left-2.5 top-2.5 rounded-full bg-amber-soft px-2.5 py-1 text-[11px] font-bold tracking-wide text-amber-soft-text shadow-sm">
          QUERO IR
        </span>
      )}
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 p-3.5 text-white">
        <p className="line-clamp-2 font-display text-base leading-tight drop-shadow-sm">
          {recommendation.name}
        </p>
        {verdictLine && (
          <p className="mt-1 text-[13px] font-semibold text-amber-soft drop-shadow-sm">
            {verdictLine}
          </p>
        )}
        {price != null && price !== "" && Number.isFinite(Number(price)) && (
          <p className="mt-0.5 text-[13px] font-semibold text-white drop-shadow-sm">
            {Number(price).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
          </p>
        )}
      </div>
      {navigating && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-white">
          <Spinner className="h-6 w-6" />
        </span>
      )}
    </>
  );

  const priceLabel =
    price != null && price !== "" && Number.isFinite(Number(price))
      ? `, ${Number(price).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} neste local`
      : "";
  const accessibleName =
    (wantToTry
      ? `${recommendation.name} — quero ir`
      : verdictLine
        ? `${recommendation.name} — ${verdictLine.replace("★", "nota")} de 5`
        : recommendation.name) + priceLabel;

  const className =
    "group relative block h-44 w-full overflow-hidden rounded-2xl bg-surface text-left shadow-sm transition-transform active:scale-[0.98] disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-accent";

  if (href) {
    return (
      <Link href={href} className={className} aria-label={accessibleName}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={className}
      aria-label={accessibleName}
      aria-busy={navigating || undefined}
    >
      {content}
    </button>
  );
}
