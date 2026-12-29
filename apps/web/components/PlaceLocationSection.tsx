"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EncyclopediaMap, type MapMarker } from "@/components/EncyclopediaMap";
import { useNearbyPlacesQuery } from "@/hooks/use-nearby-places";
import { MapPin } from "lucide-react";

interface PlaceLocationSectionProps {
  placeId?: string;
  placeName?: string;
  address?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export function PlaceLocationSection({
  placeId,
  placeName,
  address,
  neighborhood,
  city,
  state,
  zipCode,
  latitude,
  longitude,
}: PlaceLocationSectionProps) {
  const [expanded, setExpanded] = useState(false);
  // Perto daqui nasce fechadinho (Theo, 2026-12-29 às 19:52: "tem que
  // sumir se a pessoa não quiser ver" — "Então tem que ficar
  // fechadinho."): pins dos outros lugares e lista só aparecem se a
  // pessoa abrir; fechado, o mapa mostra só este local.
  const [showNearby, setShowNearby] = useState(false);
  const router = useRouter();
  // Mapa do local interessante (Theo, 2026-12-29 às 19:48–19:51: "ele só
  // mostra onde é" — "o mapa do localização ele mostre também os outros
  // endereços. E eu queria também ser capaz de acessar eles pelo mapa"
  // — "Ao clicar no ícone do local eu vou para ele."): os outros lugares
  // da enciclopédia num raio de 5 km entram como pins com nome, quero ir
  // em âmbar, e clicar no ícone navega direto para aquele local, sem
  // cartão intermediário. A lista textual abaixo é a mesma informação
  // para teclado, leitor de tela e agente.
  const nearby = useNearbyPlacesQuery(
    latitude != null && longitude != null ? { lat: latitude, lng: longitude } : null,
    5000,
  );
  const otherPlaces = (nearby.data ?? []).filter(
    (p) => p.id !== placeId && p.latitude != null && p.longitude != null,
  );
  const wantToTry = (p: (typeof otherPlaces)[number]) =>
    (p.recommendations ?? []).some((r) => r.verdict === null);

  const shortAddress = [address, neighborhood ?? city].filter(Boolean).join(" · ");
  const fullAddress = [address, neighborhood, city && state ? `${city}/${state}` : city, zipCode]
    .filter(Boolean)
    .join(" · ");

  const hasCoords = latitude != null && longitude != null;
  // destino: coords precisas quando existem, senão o texto do endereço — Google resolve sozinho.
  const destination = hasCoords ? `${latitude},${longitude}` : address;
  const directionsUrl = destination
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
    : null;

  // Sem coords: nosso mapa não existe aqui, mas "Como chegar" continua disponível se houver endereço em texto.
  if (!hasCoords) {
    if (!fullAddress && !directionsUrl) return null;
    return (
      <div className="flex flex-col gap-2">
        {fullAddress && <p className="text-sm text-neutral">{fullAddress}</p>}
        {directionsUrl && (
          
          <a  href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={placeName ? `Como chegar em ${placeName} (abre em nova aba)` : "Como chegar (abre em nova aba)"}
            className="inline-flex min-h-11 items-center self-start rounded-full bg-primary px-4 py-2 text-sm font-medium text-white shadow-sm"
          >
            Como chegar
          </a>
        )}
      </div>
    );
  }

  const markers: MapMarker[] = [
    { id: placeId ?? "place", latitude: latitude!, longitude: longitude! },
    ...(showNearby ? otherPlaces : []).map((p) => ({
      id: p.id,
      latitude: p.latitude,
      longitude: p.longitude,
      label: wantToTry(p) ? `${p.name} · quero ir` : p.name,
      variant: wantToTry(p) ? ("want" as const) : ("place" as const),
      onClick: () => router.push(`/locais/${p.id}`),
    })),
  ];

  return (
    <div className="flex flex-col gap-2">
    <div className="-mx-4 relative">
      <EncyclopediaMap
        center={{ lat: latitude!, lng: longitude! }}
        zoom={15.5}
        markers={markers}
        recenterLabel="Centralizar mapa no local"
        height={320}
        label={placeName ? `Mapa de ${placeName} e outros lugares por perto` : "Mapa do local e outros lugares por perto"}
      />

      {shortAddress && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="absolute top-3 left-3 z-10 min-h-11 max-w-[calc(100%-90px)] rounded-2xl bg-background/95 px-3 py-1.5 text-left text-sm text-text shadow-sm"
        >
          <span className={`flex items-start gap-1.5 ${expanded ? "whitespace-normal" : ""}`}>
            <MapPin size={14} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-neutral" />
            <span className={expanded ? "block whitespace-normal" : "block truncate"}>
              {expanded ? fullAddress : shortAddress}
            </span>
          </span>
        </button>
      )}

      
      <a  href={directionsUrl!}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={placeName ? `Como chegar em ${placeName} (abre em nova aba)` : "Como chegar (abre em nova aba)"}
        className="absolute bottom-3 left-3 z-10 inline-flex min-h-11 items-center rounded-full bg-primary px-4 py-2 text-sm font-medium text-white shadow-md"
      >
        Como chegar
      </a>
    </div>
    {otherPlaces.length > 0 && (
      <div className="flex flex-col gap-1">
        <button
          type="button"
          aria-expanded={showNearby}
          aria-controls="perto-daqui-lista"
          onClick={() => setShowNearby((v) => !v)}
          className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-neutral/75 bg-surface px-4 text-sm font-medium text-text"
        >
          <span>Perto daqui · {otherPlaces.length} {otherPlaces.length === 1 ? "outro lugar" : "outros lugares"}</span>
          <span aria-hidden="true">{showNearby ? "Esconder ▴" : "Mostrar ▾"}</span>
        </button>
        {showNearby && (
        <div id="perto-daqui-lista">
        <ul aria-label="Outros lugares por perto" className="flex flex-col divide-y divide-neutral/20">
          {otherPlaces.map((p) => (
            <li key={p.id}>
              <Link
                href={`/locais/${p.id}`}
                className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-sm text-text"
              >
                <span>{p.name}</span>
                <span className="shrink-0 text-neutral">
                  {wantToTry(p) ? "quero ir · " : ""}
                  {(p.recommendations ?? []).length}{" "}
                  {(p.recommendations ?? []).length === 1 ? "item" : "itens"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        </div>
        )}
      </div>
    )}
    </div>
  );
}