"use client";
import dynamic from "next/dynamic";

const PlaceMapImpl = dynamic(() => import("./PlaceMapImpl"), { ssr: false });

export interface PlaceMapProps {
  latitude: number;
  longitude: number;
  height?: number;
  /** Nome acessível do mapa (role="img"); o endereço e o "Como chegar" ficam fora dele. */
  label?: string;
}

export function PlaceMap(props: PlaceMapProps) {
  return <PlaceMapImpl {...props} />;
}