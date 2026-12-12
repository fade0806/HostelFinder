const EARTH_KM = 6371;

export function offsetKm(lat, lng, northKm, eastKm) {
  const dLat = northKm / 110.574;
  const dLng = eastKm / (111.32 * Math.cos((lat * Math.PI) / 180));
  return { lat: lat + dLat, lng: lng + dLng };
}

export function distanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export const RADIUS_CHOICES = [1, 3, 5];

export const SERVICE_BOX = {
  minLat: 33.4,
  maxLat: 33.9,
  minLng: 72.7,
  maxLng: 73.45,
};

export function insideServiceArea(lat, lng) {
  return (
    lat >= SERVICE_BOX.minLat &&
    lat <= SERVICE_BOX.maxLat &&
    lng >= SERVICE_BOX.minLng &&
    lng <= SERVICE_BOX.maxLng
  );
}
