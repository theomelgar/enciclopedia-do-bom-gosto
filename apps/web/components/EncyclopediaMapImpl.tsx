"use client";
import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { EncyclopediaMapProps, MapMarker } from "./EncyclopediaMap";
import { Crosshair } from "lucide-react";

// ADR-003: MapLibre GL JS + OpenFreeMap, estilo liberty (água/mata/ruas
// visíveis, contraste tipo Maps). Único lugar do app que conhece isso.
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

function pinEl(size: number, clickable: boolean, want = false) {
  const el = document.createElement("div");
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.borderRadius = "50% 50% 50% 0";
  el.style.background = want ? "rgb(var(--amber-soft))" : "rgb(var(--primary))"; // token âmbar, o QUERO IR do card
  el.style.boxShadow = "0 0 0 3px rgb(var(--background)), 0 2px 6px rgba(0,0,0,.4)";
  el.style.transform = "rotate(-45deg)";
  if (clickable) el.style.cursor = "pointer";
  return el;
}

function meEl() {
  const el = document.createElement("div");
  el.style.width = "16px";
  el.style.height = "16px";
  el.style.borderRadius = "50%";
  el.style.background = "rgb(var(--success))";
  el.style.border = "2px solid rgb(var(--background))";
  el.style.boxShadow = "0 0 0 4px rgb(var(--success) / .25)";
  return el;
}

function markerElement(marker: MapMarker, single: boolean) {
  if (marker.variant === "me") return meEl();
  const pin = pinEl(single ? 34 : 30, !!marker.onClick, marker.variant === "want");
  if (!marker.label) return pin;
  // Pin com nome é só visual: a alternativa textual (lista de lugares)
  // fica fora do mapa, em quem usa o componente.
  const wrapper = document.createElement("div");
  wrapper.setAttribute("aria-hidden", "true");
  wrapper.style.display = "flex";
  wrapper.style.flexDirection = "column";
  wrapper.style.alignItems = "center";
  if (marker.onClick) wrapper.style.cursor = "pointer";
  wrapper.appendChild(pin);
  const label = document.createElement("span");
  label.textContent = marker.label;
  label.style.marginTop = "2px";
  label.style.padding = "2px 8px";
  label.style.borderRadius = "999px";
  label.style.fontSize = "11px";
  label.style.fontWeight = "500";
  label.style.whiteSpace = "nowrap";
  label.style.background = "rgb(var(--background) / .95)";
  label.style.color = "rgb(var(--text))";
  label.style.boxShadow = "0 1px 3px rgba(0,0,0,.2)";
  wrapper.appendChild(label);
  if (marker.onClick) wrapper.addEventListener("click", marker.onClick);
  return wrapper;
}

export default function EncyclopediaMapImpl({
  center,
  zoom = 15.5,
  markers,
  fitBounds = false,
  recenterLabel,
  height = 320,
  label,
  footnote,
}: EncyclopediaMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerObjsRef = useRef<maplibregl.Marker[]>([]);
  const markersSignatureRef = useRef<string | null>(null);

  // Feedback de teste de Theo em 2026-12-29 às 20:16: "quando eu mexo
  // no mapa e clico em informação, informações ou experiência, o mapa
  // atualiza de novo. Qual é a necessidade disso?" Nenhuma: `markers`
  // é um array novo a cada render de quem usa o mapa e estava nas
  // dependências do efeito que cria o MapLibre — qualquer render do
  // pai (trocar de aba, por exemplo) destruía e recriava o mapa,
  // perdendo posição e zoom que a pessoa deixou. Agora o mapa nasce
  // uma vez por centro/zoom, os pins são atualizados à parte só quando
  // o conteúdo deles muda de verdade (assinatura), e a câmera nunca é
  // tocada por render do pai.
  useEffect(() => {
    if (!containerRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE_URL,
      center: [center.lng, center.lat],
      zoom,
      attributionControl: false,
      cooperativeGestures: true,
    });
    mapRef.current = map;
    markersSignatureRef.current = null;
    // canto oposto ao botão de recentralizar — evita sobreposição de clique
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "top-right");

    // O mapa é imagem para leitor de tela/agente (role="img" no contêiner);
    // canvas e controles internos do MapLibre saem da ordem de Tab.
    containerRef.current
      .querySelectorAll<HTMLElement>("canvas, button, a, [tabindex]")
      .forEach((node) => node.setAttribute("tabindex", "-1"));

    return () => {
      markerObjsRef.current.forEach((m) => m.remove());
      markerObjsRef.current = [];
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lng, zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const signature = JSON.stringify(
      markers.map((m) => [m.id, m.latitude, m.longitude, m.label ?? "", m.variant ?? "", !!m.onClick]),
    );
    if (signature === markersSignatureRef.current) return;
    markersSignatureRef.current = signature;

    markerObjsRef.current.forEach((m) => m.remove());
    const single = markers.length === 1;
    markerObjsRef.current = markers.map((marker) =>
      new maplibregl.Marker({ element: markerElement(marker, single), anchor: "bottom" })
        .setLngLat([marker.longitude, marker.latitude])
        .addTo(map),
    );

    if (fitBounds) {
      const points: [number, number][] = markers.map((m) => [m.longitude, m.latitude]);
      if (points.length === 1) {
        map.setCenter(points[0]);
        map.setZoom(15);
      } else if (points.length > 1) {
        const bounds = points.reduce(
          (b, pt) => b.extend(pt),
          new maplibregl.LngLatBounds(points[0], points[0]),
        );
        map.fitBounds(bounds, {
          padding: 48,
          maxZoom: 16,
          animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers, fitBounds, center.lat, center.lng, zoom]);

  function recenter() {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      mapRef.current?.jumpTo({ center: [center.lng, center.lat], zoom });
    } else {
      mapRef.current?.flyTo({ center: [center.lng, center.lat], zoom });
    }
  }

  return (
    <div>
      <div style={{ height }} className="relative overflow-hidden rounded-xl">
        <div ref={containerRef} role="img" aria-label={label} className="h-full w-full" />
        {recenterLabel && (
          <button
            type="button"
            aria-label={recenterLabel}
            onClick={recenter}
            className="absolute bottom-3 right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-background/95 text-base shadow-md"
          >
            <Crosshair aria-hidden="true" size={20} />
          </button>
        )}
      </div>
      {footnote && <p className="mt-1 text-xs text-neutral">{footnote}</p>}
    </div>
  );
}
