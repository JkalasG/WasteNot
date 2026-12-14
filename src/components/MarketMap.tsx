"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";
import type { PriceLevel } from "@/lib/pricing";

export type Pin = { id: string; name: string; latitude: number; longitude: number; count: number; level: PriceLevel; donation?: boolean };

const colors: Record<PriceLevel, string> = { NORMAL: "#1b4332", FLASH: "#b36b00", LAST_HOUR: "#c92a2a" };

const donationColor = "#5f3dc4";

type Props = {
  center: { latitude: number; longitude: number };
  radiusKm: number;
  pins: Pin[];
  selected: string | null;
  onSelect: (id: string) => void;
};

export function MarketMap({ center, radiusKm, pins, selected, onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const state = useRef<{ L: typeof Leaflet; map: Leaflet.Map; layer: Leaflet.LayerGroup }>(null);
  const [ready, setReady] = useState(false);
  const select = useEffectEvent((id: string) => onSelect(id));
  const start = useEffectEvent(() => center);

  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || !container.current) return;
      const { latitude, longitude } = start();
      const map = L.map(container.current).setView([latitude, longitude], 14);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map);
      L.circleMarker([latitude, longitude], { radius: 8, color: "#fff", weight: 3, fillColor: "#1c7ed6", fillOpacity: 1 }).addTo(map);
      state.current = { L, map, layer: L.layerGroup().addTo(map) };
      setReady(true);
    });

    return () => {
      cancelled = true;
      state.current?.map.stop().remove();
      state.current = null;
      setReady(false);
    };
  }, []);

  // Zoom frames the buyer and what is for sale; without pins, the chosen radius.
  const framed = useEffectEvent(() => pins.map((pin) => [pin.latitude, pin.longitude] as [number, number]));
  useEffect(() => {
    if (!state.current) return;
    const { L, map } = state.current;
    const { latitude, longitude } = start();
    // Not animated: switching to the list in mid-zoom would leave Leaflet on a removed map.
    const points = framed();
    const bounds = points.length
      ? L.latLngBounds([[latitude, longitude], ...points])
      : L.latLng(latitude, longitude).toBounds(radiusKm * 2000);
    map.fitBounds(bounds, { animate: false, maxZoom: 15, padding: [40, 40] });
  }, [radiusKm, ready]);

  // Prices tick every second: markers are redrawn only when they look different.
  const signature = JSON.stringify([pins.map((p) => [p.id, p.count, p.level, p.donation, p.latitude, p.longitude]), selected]);
  const currentPins = useEffectEvent(() => pins);

  useEffect(() => {
    if (!state.current) return;
    const { L, layer } = state.current;
    layer.clearLayers();

    for (const pin of currentPins()) {
      const size = pin.id === selected ? 44 : 34;
      // Only fixed colours and a number go into the HTML, never text from users.
      const html = `<span style="display:flex;width:${size}px;height:${size}px;align-items:center;justify-content:center;border-radius:999px;border:3px solid #fff;box-shadow:0 1px 6px #0006;background:${pin.donation ? donationColor : colors[pin.level]};color:#fff;font-weight:700">${Number(pin.count)}</span>`;
      L.marker([pin.latitude, pin.longitude], {
        title: pin.name,
        icon: L.divIcon({ html, className: "", iconSize: [size, size], iconAnchor: [size / 2, size / 2] }),
      })
        .on("click", () => select(pin.id))
        .addTo(layer);
    }
  }, [signature, selected, ready]);

  return <div ref={container} className="isolate h-80 w-full rounded-2xl border border-forest/25 sm:h-96" />;
}
