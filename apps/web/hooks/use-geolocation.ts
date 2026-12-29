"use client";
import { useCallback, useState } from "react";

export type GeolocationStatus = "idle" | "loading" | "granted" | "denied" | "unsupported";

export function useGeolocation() {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<GeolocationStatus>("idle");

  const request = useCallback(() => {
    if (!navigator.geolocation) {
      setStatus("unsupported");
      setError("Geolocalização não suportada neste navegador.");
      return;
    }
    setStatus("loading");
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setStatus("granted");
      },
      () => {
        setStatus("denied");
        setError("Permissão de localização negada. Ative nas configurações do navegador e tente de novo.");
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }, []);

  return { coords, error, status, request };
}
