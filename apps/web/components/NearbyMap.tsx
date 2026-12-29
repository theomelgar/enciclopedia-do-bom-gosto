"use client";
import type { NearbyPlace } from "@/hooks/use-nearby-places";
import { EncyclopediaMap, type MapMarker } from "./EncyclopediaMap";

export interface NearbyMapProps {
  center?: { lat: number; lng: number }; // opcional — mapa funciona sem geolocalização
  places: NearbyPlace[];
  onSelectPlace?: (placeId: string) => void;
  height?: number;
}

// Perto de mim = configuração do mapa único (EncyclopediaMap): vários
// pins com nome, ponto da pessoa e enquadramento de todos. Ver pergunta
// de Theo em 2026-12-29 às 19:48 sobre os "dois mapas".
export function NearbyMap({ center, places, onSelectPlace, height = 320 }: NearbyMapProps) {
  const validPlaces = places.filter((p) => p.latitude != null && p.longitude != null);
  const fallback =
    center ??
    (validPlaces[0]
      ? { lat: validPlaces[0].latitude, lng: validPlaces[0].longitude }
      : { lat: 0, lng: 0 });
  const markers: MapMarker[] = [
    ...(center
      ? [{ id: "me", latitude: center.lat, longitude: center.lng, variant: "me" as const }]
      : []),
    ...validPlaces.map((p) => ({
      id: p.id,
      latitude: p.latitude,
      longitude: p.longitude,
      label: p.name,
      onClick: () => onSelectPlace?.(p.id),
    })),
  ];
  const semCoordenadas = places.length - validPlaces.length;
  return (
    <EncyclopediaMap
      center={fallback}
      zoom={13}
      markers={markers}
      fitBounds
      height={height}
      label="Mapa de lugares próximos"
      footnote={
        semCoordenadas > 0
          ? `${semCoordenadas} local(is) sem coordenadas — endereço digitado manualmente.`
          : undefined
      }
    />
  );
}
