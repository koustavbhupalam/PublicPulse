import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, CircleMarker, Tooltip, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import { categoryLabel } from '../lib/format';

// Vite needs the default marker images wired explicitly.
L.Icon.Default.mergeOptions({ iconUrl: markerIcon, iconRetinaUrl: markerIcon2x, shadowUrl: markerShadow });

const TILE = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function ClickToPick({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function FlyTo({ point }) {
  const map = useMap();
  useEffect(() => {
    if (point?.lat != null) map.flyTo([point.lat, point.lng], Math.max(map.getZoom(), 14), { duration: 0.6 });
  }, [point?.lat, point?.lng, map]);
  return null;
}

/** Click the map to drop a pin for the complaint location. */
export function MapPicker({ center, value, onChange, height = 320 }) {
  return (
    <MapContainer center={[center.lat, center.lng]} zoom={12} style={{ height }} scrollWheelZoom>
      <TileLayer url={TILE} attribution={ATTR} />
      <ClickToPick onPick={onChange} />
      <FlyTo point={value} />
      {value?.lat != null && <Marker position={[value.lat, value.lng]} />}
    </MapContainer>
  );
}

export function PointMap({ point, height = 220 }) {
  if (point?.lat == null) return null;
  return (
    <MapContainer center={[point.lat, point.lng]} zoom={15} style={{ height }} scrollWheelZoom={false}>
      <TileLayer url={TILE} attribution={ATTR} />
      <Marker position={[point.lat, point.lng]} />
    </MapContainer>
  );
}

/** Hotspots: one circle per ward, sized by complaint count, red when many are open. */
export function HotspotMap({ center, hotspots = [], height = 380 }) {
  const max = Math.max(1, ...hotspots.map((h) => h.total));
  return (
    <MapContainer center={[center.lat, center.lng]} zoom={12} style={{ height }} scrollWheelZoom={false}>
      <TileLayer url={TILE} attribution={ATTR} />
      {hotspots
        .filter((h) => h.lat != null)
        .map((h) => {
          const openShare = h.total ? h.open / h.total : 0;
          const color = openShare > 0.5 ? '#e11d48' : openShare > 0.25 ? '#f59e0b' : '#0d9488';
          return (
            <CircleMarker
              key={h.ward}
              center={[h.lat, h.lng]}
              radius={10 + (h.total / max) * 26}
              pathOptions={{ color, fillColor: color, fillOpacity: 0.35, weight: 2 }}
            >
              <Tooltip>
                <strong>{h.ward}</strong>
                <br />
                {h.total} complaints · {h.open} open
                <br />
                Most common: {categoryLabel(h.topCategory)}
              </Tooltip>
            </CircleMarker>
          );
        })}
    </MapContainer>
  );
}
