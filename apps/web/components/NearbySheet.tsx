"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useGeolocation } from "@/hooks/use-geolocation";
import { useNearbyPlacesQuery } from "@/hooks/use-nearby-places";
import { NearbyMap } from "@/components/NearbyMap";
import { Skeleton, Spinner } from "@/components/Skeleton";
import { Dialog, DialogCloseButton } from "@/components/Dialog";

const RADIUS_OPTIONS = [1000, 3000, 5000] as const;

export function NearbySheet({ onClose }: { onClose: () => void }) {
  const { coords, error, status, request } = useGeolocation();
  const [radius, setRadius] = useState<number>(3000);
  const nearby = useNearbyPlacesQuery(coords ?? null, radius);
  const router = useRouter();

  return (
    <Dialog label="Perto de mim" onClose={onClose} panelClassName="w-full sm:max-w-lg bg-background rounded-t-2xl sm:rounded-2xl p-5 flex flex-col gap-3 max-h-[90vh] overflow-y-auto">
        <header className="flex items-center justify-between">
          <h2 className="font-display text-lg text-primary-accent">Perto de mim</h2>
          <DialogCloseButton onClose={onClose} />
        </header>

        {!coords && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-neutral">
              Ative sua localização pra ver o que está perto de você agora.
            </p>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <button
              onClick={request}
              disabled={status === "loading" || status === "unsupported"}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-medium text-white disabled:opacity-60"
            >
              {status === "loading" && <Spinner />}
              {status === "loading" ? "Buscando localização..." : "Ativar localização"}
            </button>
          </div>
        )}

        {coords && (
          <>
            <div className="flex gap-2">
              {RADIUS_OPTIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={radius === r}
                  onClick={() => setRadius(r)}
                  className={`min-h-11 rounded-full px-4 py-1 text-sm transition active:scale-[0.97] ${radius === r ? "bg-primary text-white" : "bg-surface text-text border border-neutral/75"}`}
                >
                  {r / 1000}km
                </button>
              ))}
            </div>

            {nearby.isLoading && (<div role="status" aria-label="Carregando lugares próximos"><Skeleton className="h-72 w-full rounded-2xl" /></div>)}
            {nearby.data?.length === 0 && <p className="text-sm text-neutral">Nada num raio de {radius / 1000}km.</p>}
            {nearby.data && nearby.data.length > 0 && (
              <>
                <NearbyMap center={coords} places={nearby.data} onSelectPlace={(id) => router.push(`/locais/${id}`)} />
                {/* Alternativa textual ao mapa: mesma informação, alcançável
                    por teclado, leitor de tela e agente. */}
                <ul aria-label="Lugares próximos" className="flex flex-col divide-y divide-neutral/20">
                  {nearby.data.map((place) => (
                    <li key={place.id}>
                      <button
                        type="button"
                        onClick={() => router.push(`/locais/${place.id}`)}
                        className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-sm text-text"
                      >
                        <span>{place.name}</span>
                        {place.recommendations?.length > 0 && (
                          <span className="shrink-0 text-neutral">
                            {place.recommendations.length}{" "}
                            {place.recommendations.length === 1 ? "recomendação" : "recomendações"}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
    </Dialog>
  );
}