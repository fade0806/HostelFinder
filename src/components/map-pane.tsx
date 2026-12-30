import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

export type MapPin = {
  id: string;
  lat: number;
  lng: number;
  label: string;
  kind: "campus" | "hostel";
};

export function MapPane({
  pins,
  onPick,
  label,
}: {
  pins: MapPin[];
  onPick?: (lat: number, lng: number) => void;
  label: string;
}) {
  const node = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const pinKey = pins.map((pin) => `${pin.id}:${pin.lat.toFixed(5)}:${pin.lng.toFixed(5)}:${pin.kind}`).join("|");

  useEffect(() => {
    let cancelled = false;
    let layer: import("leaflet").LayerGroup | null = null;

    void (async () => {
      const loaded = await import("leaflet");
      const L = loaded.default ?? loaded;
      if (cancelled || !node.current) return;
      if (!mapRef.current) {
        mapRef.current = L.map(node.current, { scrollWheelZoom: false });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxZoom: 18,
        }).addTo(mapRef.current);
        mapRef.current.on("click", (event) => {
          const pick = onPickRef.current;
          if (!pick) return;
          pick(Number(event.latlng.lat.toFixed(6)), Number(event.latlng.lng.toFixed(6)));
        });
      }
      const map = mapRef.current;
      layer = L.layerGroup().addTo(map);
      const bounds: [number, number][] = [];
      for (const pin of pins) {
        if (!Number.isFinite(pin.lat) || !Number.isFinite(pin.lng)) continue;
        bounds.push([pin.lat, pin.lng]);
        const popup = document.createElement("div");
        popup.textContent = pin.label;
        L.circleMarker([pin.lat, pin.lng], {
          radius: pin.kind === "campus" ? 9 : 7,
          color: pin.kind === "campus" ? "#0c3a30" : "#7a3010",
          weight: 2,
          fillColor: pin.kind === "campus" ? "#f6f1e6" : "#7a3010",
          fillOpacity: 1,
        })
          .bindPopup(popup)
          .addTo(layer);
      }
      if (bounds.length === 1) map.setView(bounds[0], 14);
      else if (bounds.length > 1) map.fitBounds(bounds, { padding: [28, 28], maxZoom: 15 });
      else map.setView([33.684, 73.047], 11);
      map.invalidateSize();
    })();

    return () => {
      cancelled = true;
      layer?.remove();
    };
    // pinKey captures the pin list without retriggering on a new array identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinKey]);

  useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div>
      <div ref={node} className="h-[280px] w-full overflow-hidden rounded-2xl border border-line bg-ok-bg sm:sticky sm:top-16 sm:h-[480px]" role="region" aria-label={label} />
      <p className="mt-2 text-sm text-muted">
        {onPick
          ? "Click the map to drop the pin. You can also type the coordinates."
          : "OpenStreetMap tiles. The list still works if the map does not load."}
      </p>
    </div>
  );
}
