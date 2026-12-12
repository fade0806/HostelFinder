import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import iconUrl from "leaflet/dist/images/marker-icon.png";
import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";

const icon = L.icon({
  iconUrl,
  iconRetinaUrl,
  shadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

export default function MapView({ university, hostels }) {
  const node = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    if (!node.current || !university) return undefined;
    if (!mapRef.current) {
      mapRef.current = L.map(node.current, { scrollWheelZoom: false });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 18,
      }).addTo(mapRef.current);
    }
    const map = mapRef.current;
    const group = L.layerGroup().addTo(map);
    const campus = L.circleMarker([university.lat, university.lng], {
      radius: 8,
      color: "#1f3d32",
      weight: 2,
      fillColor: "#f3efe6",
      fillOpacity: 1,
    }).bindPopup(university.name);
    campus.addTo(group);
    const points = [[university.lat, university.lng]];
    for (const hostel of hostels) {
      if (!Number.isFinite(hostel.lat) || !Number.isFinite(hostel.lng)) continue;
      points.push([hostel.lat, hostel.lng]);
      const popup = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = hostel.title;
      popup.append(title, document.createElement("br"), document.createTextNode(`${hostel.distanceKm} km`));
      L.marker([hostel.lat, hostel.lng], { icon }).bindPopup(popup).addTo(group);
    }
    map.fitBounds(points, { padding: [24, 24], maxZoom: 15 });
    return () => {
      group.remove();
    };
  }, [university, hostels]);

  useEffect(() => () => mapRef.current?.remove(), []);

  return <div ref={node} className="map" role="region" aria-label="Map of matching hostels" />;
}
