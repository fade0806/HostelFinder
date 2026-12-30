import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export default function PointMap({ onPick }) {
  const node = useRef(null);
  const pick = useRef(onPick);
  pick.current = onPick;

  useEffect(() => {
    if (!node.current) return undefined;
    const map = L.map(node.current, { scrollWheelZoom: false }).setView([33.6844, 73.0479], 11);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 18,
    }).addTo(map);
    let marker;
    map.on("click", (event) => {
      if (marker) marker.remove();
      marker = L.circleMarker(event.latlng, { radius: 8, color: "#0e3b32", fillColor: "#f4fbf7", fillOpacity: 1 }).addTo(map);
      pick.current(event.latlng.lat.toFixed(6), event.latlng.lng.toFixed(6));
    });
    return () => map.remove();
  }, []);

  return <div ref={node} className="map" role="application" aria-label="Click the map to set the hostel location" />;
}
