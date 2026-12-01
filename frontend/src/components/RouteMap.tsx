import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip } from 'react-leaflet';
import { coordsFor } from '../lib/cities';
import type { Trip } from '../store/types';

/**
 * Route display with OpenStreetMap (free, no API key).
 * Uses the stored coordinates, or looks the city up by name.
 * It is a straight line between the two points: there is no live GPS in this version.
 */
export function RouteMap({ trip }: { trip: Trip }) {
  const from = trip.originLat != null && trip.originLng != null ? ([trip.originLat, trip.originLng] as [number, number]) : coordsFor(trip.origin);
  const to = trip.destinationLat != null && trip.destinationLng != null ? ([trip.destinationLat, trip.destinationLng] as [number, number]) : coordsFor(trip.destination);

  if (!from || !to) {
    const pct = trip.status === 'delivered' ? 100 : trip.status === 'in_transit' || trip.status === 'delayed' ? 55 : 0;
    return (
      <div className="route-fallback" aria-label={`${trip.origin} to ${trip.destination}`}>
        <div style={{ position: 'absolute', left: 24, right: 24, top: 58, height: 4, borderRadius: 4, background: 'var(--line)' }} />
        <div style={{ position: 'absolute', left: 24, top: 58, height: 4, borderRadius: 4, background: 'var(--green)', width: `calc((100% - 48px) * ${pct / 100})`, transition: 'width 1s' }} />
        <span style={{ position: 'absolute', left: 16, top: 80, fontWeight: 700 }}>{trip.origin}</span>
        <span style={{ position: 'absolute', right: 16, top: 80, fontWeight: 700 }}>{trip.destination}</span>
        <span style={{ position: 'absolute', top: 30, left: `calc(24px + (100% - 48px) * ${pct / 100} - 14px)`, fontSize: '1.5rem' }}>🚚</span>
      </div>
    );
  }

  const done = trip.status === 'delivered';
  const moving = trip.status === 'in_transit' || trip.status === 'delayed';
  const mid: [number, number] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];

  return (
    <div className="map-box">
      <MapContainer bounds={[from, to]} boundsOptions={{ padding: [40, 40] }} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Polyline positions={[from, to]} pathOptions={{ color: done ? '#1F8A52' : '#2D6FB8', weight: 5, dashArray: done ? undefined : '10 10' }} />
        <CircleMarker center={from} radius={9} pathOptions={{ color: '#1F8A52', fillColor: '#fff', fillOpacity: 1, weight: 4 }}>
          <Tooltip permanent direction="top">{trip.origin}</Tooltip>
        </CircleMarker>
        <CircleMarker center={to} radius={9} pathOptions={{ color: '#1F8A52', fillColor: done ? '#1F8A52' : '#fff', fillOpacity: 1, weight: 4 }}>
          <Tooltip permanent direction="top">{trip.destination}</Tooltip>
        </CircleMarker>
        {moving && trip.currentLocation && (
          <CircleMarker center={mid} radius={7} pathOptions={{ color: '#FFB020', fillColor: '#FFB020', fillOpacity: 1 }}>
            <Tooltip direction="bottom">Last reported: {trip.currentLocation} (approximate)</Tooltip>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}
