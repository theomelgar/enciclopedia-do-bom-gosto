"use client";
import dynamic from "next/dynamic";

// Um mapa só para o app inteiro (pergunta de Theo em 2026-12-29 às 19:48:
// "porquê que a gente está usando dois mapas diferentes um para o perto e
// outro para o mapa do local"). Não eram duas bibliotecas: os dois já
// eram MapLibre GL JS + OpenFreeMap estilo liberty, como manda o ADR-003
// — a duplicação era de implementação (pin, estilo, atribuição, gestos,
// acessibilidade repetidos em PlaceMapImpl e NearbyMapImpl). Agora a
// implementação é esta; mapa do local e Perto de mim são só configurações
// dela (um pin com recentralizar × vários pins com nome e fitBounds).
const EncyclopediaMapImpl = dynamic(() => import("./EncyclopediaMapImpl"), { ssr: false });

export interface MapMarker {
  id: string;
  latitude: number;
  longitude: number;
  /** Rótulo visível sob o pin (Perto de mim); sem rótulo, só o pin. */
  label?: string;
  /** "me" é o ponto da pessoa; "place" é pin de local; "want" é local com item quero ir (âmbar do card). */
  variant?: "place" | "me" | "want";
  onClick?: () => void;
}

export interface EncyclopediaMapProps {
  center: { lat: number; lng: number };
  zoom?: number;
  markers: MapMarker[];
  /** Enquadra todos os marcadores (Perto de mim). */
  fitBounds?: boolean;
  /** Botão de voltar ao centro (mapa do local). */
  recenterLabel?: string;
  height?: number;
  /** Nome acessível do mapa (role="img"); texto equivalente fica fora dele. */
  label: string;
  /** Aviso sob o mapa, ex.: locais sem coordenadas. */
  footnote?: string;
}

export function EncyclopediaMap(props: EncyclopediaMapProps) {
  return <EncyclopediaMapImpl {...props} />;
}
