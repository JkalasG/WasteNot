"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { Map as LeafletMap, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";

export type Position = { latitude: number; longitude: number };

const pin = `<svg viewBox="0 0 24 32" width="32" height="42"><path d="M12 0a12 12 0 0 0-12 12c0 9 12 20 12 20s12-11 12-20A12 12 0 0 0 12 0Z" fill="#1b4332"/><circle cx="12" cy="12" r="5" fill="#2ecc71"/></svg>`;

/** Click the map, drag the pin or use the device location. */
export function LocationPicker({ value, onChange }: { value: Position; onChange: (next: Position) => void }) {
  const t = useTranslations("profile");
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap>(null);
  const marker = useRef<Marker>(null);
  const [locationFailed, setLocationFailed] = useState(false);

  const move = useEffectEvent((latitude: number, longitude: number) => {
    onChange({ latitude: Number(latitude.toFixed(6)), longitude: Number(longitude.toFixed(6)) });
  });
  const initial = useEffectEvent(() => value);

  useEffect(() => {
    let cancelled = false;

    // Leaflet touches `window`, so it is loaded only in the browser.
    void import("leaflet").then((L) => {
      if (cancelled || !container.current) return;
      const { latitude, longitude } = initial();

      map.current = L.map(container.current).setView([latitude, longitude], 15);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map.current);

      marker.current = L.marker([latitude, longitude], {
        draggable: true,
        icon: L.divIcon({ html: pin, className: "", iconSize: [32, 42], iconAnchor: [16, 42] }),
      }).addTo(map.current);

      map.current.on("click", (event) => {
        const point = event.latlng.wrap();
        move(point.lat, point.lng);
      });
      marker.current.on("dragend", () => {
        const point = marker.current!.getLatLng().wrap();
        move(point.lat, point.lng);
      });
    });

    return () => {
      cancelled = true;
      map.current?.stop().remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    marker.current?.setLatLng([value.latitude, value.longitude]);
    map.current?.panTo([value.latitude, value.longitude], { animate: false });
  }, [value.latitude, value.longitude]);

  function locate() {
    setLocationFailed(false);
    if (!navigator.geolocation) return setLocationFailed(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => onChange({ latitude: coords.latitude, longitude: coords.longitude }),
      () => setLocationFailed(true),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <div className="space-y-2">
      {/* `isolate` keeps Leaflet's z-indexes below the rest of the page. */}
      <div ref={container} className="isolate h-64 w-full rounded-xl border border-forest/25" />
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>{t("mapHint")}</span>
        <button type="button" onClick={locate} className="font-semibold underline">
          {t("useMyLocation")}
        </button>
      </div>
      {locationFailed && (
        <p role="alert" className="notice-error">
          {t("locationFailed")}
        </p>
      )}
    </div>
  );
}
