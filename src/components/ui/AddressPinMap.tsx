import React, { useEffect, useRef, useState } from 'react';
import { mapConfig, type MapLayerMode } from '../../core/config/map.config';

interface AddressPinMapProps {
  latitude: number;
  longitude: number;
  onPinChange: (lat: number, lng: number) => void;
  height?: string;
}

type PinMapLayer = MapLayerMode;

const PIN_TILE_LAYERS = {
  STREET: mapConfig.street,
  SATELLITE: mapConfig.satellite,
};

/**
 * Interactive Leaflet Map Pin Picker for Customer Delivery Addresses.
 * - Uses genuine OpenStreetMap / Esri Satellite tiles with required attribution.
 * - Supports dragging the pin or clicking anywhere on the map to adjust exact coordinates.
 */
export const AddressPinMap: React.FC<AddressPinMapProps> = ({
  latitude,
  longitude,
  onPinChange,
  height = '220px',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const onPinChangeRef = useRef(onPinChange);
  const [layerMode, setLayerMode] = useState<PinMapLayer>('STREET');

  useEffect(() => {
    onPinChangeRef.current = onPinChange;
  }, [onPinChange]);

  // Initialize Leaflet Map once
  useEffect(() => {
    const L = (window as any).L;
    if (!L || !containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [latitude, longitude],
      zoom: 16,
      zoomControl: true,
      attributionControl: true,
    });

    const cfg = PIN_TILE_LAYERS.STREET;
    tileLayerRef.current = L.tileLayer(cfg.url, {
      maxZoom: cfg.maxZoom,
      attribution: cfg.attribution,
      ...(cfg.subdomains ? { subdomains: cfg.subdomains } : {}),
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: 'custom-customer-pin-wrapper',
      html: `
        <div style="display: flex; flex-direction: column; align-items: center;">
          <div style="background-color: #10b981; width: 34px; height: 34px; border-radius: 50%; border: 3px solid white; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(0,0,0,0.35); cursor: grab;">
            <span style="font-size: 16px;">📍</span>
          </div>
        </div>
      `,
      iconSize: [34, 34],
      iconAnchor: [17, 34],
    });

    const marker = L.marker([latitude, longitude], {
      icon: pinIcon,
      draggable: true,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onPinChangeRef.current(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
    });

    map.on('click', (e: any) => {
      const nextLat = Number(e.latlng.lat.toFixed(6));
      const nextLng = Number(e.latlng.lng.toFixed(6));
      marker.setLatLng([nextLat, nextLng]);
      onPinChangeRef.current(nextLat, nextLng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    // Ensure proper tile sizing inside modal animations
    setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      tileLayerRef.current = null;
    };
  }, []);

  // Update tile layer when toggling Street / Satellite
  useEffect(() => {
    const map = mapRef.current;
    const L = (window as any).L;
    if (!map || !L) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const cfg = PIN_TILE_LAYERS[layerMode];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      maxZoom: cfg.maxZoom,
      attribution: cfg.attribution,
      ...(cfg.subdomains ? { subdomains: cfg.subdomains } : {}),
    }).addTo(map);
  }, [layerMode]);

  // Keep marker & map centered when coordinates change externally (e.g., GPS button)
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    const current = marker.getLatLng();
    if (Math.abs(current.lat - latitude) > 0.00001 || Math.abs(current.lng - longitude) > 0.00001) {
      marker.setLatLng([latitude, longitude]);
      map.setView([latitude, longitude], Math.max(map.getZoom(), 16));
    }
  }, [latitude, longitude]);

  return (
    <div className="relative w-full rounded-xl overflow-hidden border border-border-primary bg-bg-tertiary" style={{ height }}>
      <div ref={containerRef} className="w-full h-full z-0" />

      <div className="absolute top-2 right-2 z-[400] flex bg-white/95 backdrop-blur rounded-lg border border-slate-200 shadow-sm p-0.5 text-[10px] font-extrabold">
        <button
          type="button"
          onClick={() => setLayerMode('STREET')}
          className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
            layerMode === 'STREET' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Map
        </button>
        <button
          type="button"
          onClick={() => setLayerMode('SATELLITE')}
          className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
            layerMode === 'SATELLITE' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Satellite
        </button>
      </div>
    </div>
  );
};

export default AddressPinMap;
