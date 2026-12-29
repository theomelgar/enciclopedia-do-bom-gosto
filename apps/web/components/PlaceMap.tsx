"use client";
import { EncyclopediaMap } from "./EncyclopediaMap";

export interface PlaceMapProps {
  latitude: number;
  longitude: number;
  height?: number;
  /** Nome acessível do mapa (role="img"); o endereço e o "Como chegar" ficam fora dele. */
  label?: string;
}

// Mapa do local = configuração do mapa único (EncyclopediaMap): um pin,
// zoom de rua e botão de recentralizar. Ver pergunta de Theo em
// 2026-12-29 às 19:48 sobre os "dois mapas".
export function PlaceMap({ latitude, longitude, height = 320, label = "Mapa do local" }: PlaceMapProps) {
  return (
    <EncyclopediaMap
      center={{ lat: latitude, lng: longitude }}
      zoom={15.5}
      markers={[{ id: "place", latitude, longitude }]}
      recenterLabel="Centralizar mapa no local"
      height={height}
      label={label}
    />
  );
}
