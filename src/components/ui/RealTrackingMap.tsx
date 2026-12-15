import React, { useEffect, useRef, useState } from 'react';
import { mapConfig, type MapLayerMode } from '../../core/config/map.config';

export interface LocationPoint {
  lat: number;
  lng: number;
  name?: string;
  address?: string;
}

interface RealTrackingMapProps {
  storeLocation: LocationPoint;
  customerLocation: LocationPoint;
  riderLocation?: LocationPoint | null;
  height?: string;
  activeStep?: 'TO_STORE' | 'TO_CUSTOMER' | 'DELIVERED';
  onRouteCalculated?: (metrics: { distanceKm: number; durationMins: number }) => void;
}

const TILE_LAYERS = {
  STREET: mapConfig.street,
  SATELLITE: mapConfig.satellite,
};

export const RealTrackingMap: React.FC<RealTrackingMapProps> = ({
  storeLocation,
  customerLocation,
  riderLocation,
  height = '360px',
  activeStep = 'TO_CUSTOMER',
  onRouteCalculated,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const storeMarkerRef = useRef<any>(null);
  const customerMarkerRef = useRef<any>(null);
  const riderMarkerRef = useRef<any>(null);
  const routePolylineRef = useRef<any>(null);

  const [layerMode, setLayerMode] = useState<MapLayerMode>('STREET');
  const [routeInfo, setRouteInfo] = useState<{ distanceKm: number; durationMins: number } | null>(null);
  const [routeStatus, setRouteStatus] = useState<'IDLE' | 'LOADING' | 'READY' | 'UNAVAILABLE'>('IDLE');

  // Helper to create custom div icons for Leaflet
  const createDivIcon = (type: 'STORE' | 'CUSTOMER' | 'RIDER') => {
    const L = (window as any).L;
    if (!L) return null;
    if (type === 'STORE') {
      return L.divIcon({
        className: 'custom-map-marker-store',
        html: `
          <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
            <div style="background-color: #10b981; width: 36px; height: 36px; border-radius: 50%; border: 3px solid white; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(0,0,0,0.3);">
              <span style="font-size: 18px;">🏪</span>
            </div>
            <span style="background-color: rgba(15, 23, 42, 0.85); color: #10b981; font-size: 9px; font-weight: 800; padding: 2px 6px; border-radius: 4px; margin-top: 2px; text-transform: uppercase; border: 1px solid rgba(16, 185, 129, 0.4); white-space: nowrap;">Store</span>
          </div>
        `,
        iconSize: [40, 56],
        iconAnchor: [20, 28],
      });
    }

    if (type === 'CUSTOMER') {
      return L.divIcon({
        className: 'custom-map-marker-customer',
        html: `
          <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
            <div style="background-color: #8b5cf6; width: 36px; height: 36px; border-radius: 50%; border: 3px solid white; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(0,0,0,0.3);">
              <span style="font-size: 18px;">🏠</span>
            </div>
            <span style="background-color: rgba(15, 23, 42, 0.85); color: #a78bfa; font-size: 9px; font-weight: 800; padding: 2px 6px; border-radius: 4px; margin-top: 2px; text-transform: uppercase; border: 1px solid rgba(139, 92, 246, 0.4); white-space: nowrap;">Customer</span>
          </div>
        `,
        iconSize: [40, 56],
        iconAnchor: [20, 28],
      });
    }

    // RIDER (actual GPS pin — no fabricated movement animation)
    return L.divIcon({
      className: 'custom-map-marker-rider',
      html: `
        <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
          <div style="background-color: #059669; width: 36px; height: 36px; border-radius: 50%; border: 3px solid white; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 14px rgba(0,0,0,0.4); z-index: 10;">
            <span style="font-size: 18px;">🛵</span>
          </div>
          <span style="background-color: #059669; color: white; font-size: 9px; font-weight: 800; padding: 2px 6px; border-radius: 4px; margin-top: 2px; text-transform: uppercase; border: 1px solid white; white-space: nowrap; z-index: 10;">Rider GPS</span>
        </div>
      `,
      iconSize: [44, 60],
      iconAnchor: [22, 30],
    });
  };

  // Initialize Map with required attribution control
  useEffect(() => {
    const L = (window as any).L;
    if (!L || !mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        zoomControl: true,
        attributionControl: true,
      }).setView([storeLocation.lat, storeLocation.lng], 14);

      const initialConfig = TILE_LAYERS.STREET;
      tileLayerRef.current = L.tileLayer(initialConfig.url, {
        maxZoom: initialConfig.maxZoom,
        attribution: initialConfig.attribution,
        ...(initialConfig.subdomains ? { subdomains: initialConfig.subdomains } : {}),
      }).addTo(map);

      mapInstanceRef.current = map;
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        tileLayerRef.current = null;
        storeMarkerRef.current = null;
        customerMarkerRef.current = null;
        riderMarkerRef.current = null;
        routePolylineRef.current = null;
      }
    };
  }, []);

  // Switch Street / Satellite tile layer cleanly with proper attribution
  useEffect(() => {
    const map = mapInstanceRef.current;
    const L = (window as any).L;
    if (!map || !L) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const cfg = TILE_LAYERS[layerMode];
    tileLayerRef.current = L.tileLayer(cfg.url, {
      maxZoom: cfg.maxZoom,
      attribution: cfg.attribution,
      ...(cfg.subdomains ? { subdomains: cfg.subdomains } : {}),
    }).addTo(map);
  }, [layerMode]);

  // Update Markers & Real Road Route (OSRM)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const L = (window as any).L;
    if (!map || !L) return;

    const controller = new AbortController();

    // 1. Update / Create Store Marker
    if (!storeMarkerRef.current) {
      storeMarkerRef.current = L.marker([storeLocation.lat, storeLocation.lng], {
        icon: createDivIcon('STORE'),
      })
        .addTo(map)
        .bindPopup(`<b>${storeLocation.name || 'Store'}</b><br/>${storeLocation.address || ''}`);
    } else {
      storeMarkerRef.current.setLatLng([storeLocation.lat, storeLocation.lng]);
    }

    // 2. Update / Create Customer Marker
    if (!customerMarkerRef.current) {
      customerMarkerRef.current = L.marker([customerLocation.lat, customerLocation.lng], {
        icon: createDivIcon('CUSTOMER'),
      })
        .addTo(map)
        .bindPopup(`<b>Customer Delivery Address</b><br/>${customerLocation.address || ''}`);
    } else {
      customerMarkerRef.current.setLatLng([customerLocation.lat, customerLocation.lng]);
    }

    // 3. Update / Create Rider Marker (ONLY from real GPS coordinates)
    const hasLiveRiderGps = Boolean(
      riderLocation &&
      typeof riderLocation.lat === 'number' &&
      typeof riderLocation.lng === 'number' &&
      Number.isFinite(riderLocation.lat) &&
      Number.isFinite(riderLocation.lng) &&
      (riderLocation.lat !== 0 || riderLocation.lng !== 0)
    );

    if (hasLiveRiderGps && riderLocation) {
      if (!riderMarkerRef.current) {
        riderMarkerRef.current = L.marker([riderLocation.lat, riderLocation.lng], {
          icon: createDivIcon('RIDER'),
        })
          .addTo(map)
          .bindPopup('<b>Live Rider Device GPS</b>');
      } else {
        riderMarkerRef.current.setLatLng([riderLocation.lat, riderLocation.lng]);
      }
    } else if (riderMarkerRef.current) {
      map.removeLayer(riderMarkerRef.current);
      riderMarkerRef.current = null;
    }

    // 4. Auto-fit bounds
    const boundsPoints: any[] = [
      [storeLocation.lat, storeLocation.lng],
      [customerLocation.lat, customerLocation.lng],
    ];
    if (hasLiveRiderGps && riderLocation) {
      boundsPoints.push([riderLocation.lat, riderLocation.lng]);
    }

    const bounds = L.latLngBounds(boundsPoints);
    map.fitBounds(bounds, { padding: [50, 50] });

    // 5. Fetch OSRM Real Road Route (never fabricate straight-line routes)
    const fetchRealRoute = async () => {
      setRouteStatus('LOADING');
      try {
        let startPt = storeLocation;
        let endPt = customerLocation;

        if (hasLiveRiderGps && riderLocation) {
          if (activeStep === 'TO_STORE') {
            startPt = riderLocation;
            endPt = storeLocation;
          } else {
            startPt = riderLocation;
            endPt = customerLocation;
          }
        }

        const osrmUrl = `${mapConfig.routingBaseUrl}/route/v1/driving/${startPt.lng},${startPt.lat};${endPt.lng},${endPt.lat}?overview=full&geometries=geojson`;
        const res = await fetch(osrmUrl, { signal: controller.signal });
        const data = await res.json();

        if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          const coordsGeoJSON: [number, number][] = route.geometry.coordinates;
          const latLngList: any[] = coordsGeoJSON.map((c) => [c[1], c[0]]);

          const distanceKm = parseFloat((route.distance / 1000).toFixed(2));
          const durationMins = Math.ceil(route.duration / 60);

          // If distance exceeds local delivery threshold (>50km), suppress misleading ETA
          if (distanceKm > 50.0) {
            console.warn('[RealTrackingMap] Route distance exceeds local threshold:', distanceKm, 'km');
            if (routePolylineRef.current) {
              map.removeLayer(routePolylineRef.current);
              routePolylineRef.current = null;
            }
            setRouteInfo(null);
            setRouteStatus('UNAVAILABLE');
            return;
          }

          setRouteInfo({ distanceKm, durationMins });
          setRouteStatus('READY');
          if (onRouteCalculated) {
            onRouteCalculated({ distanceKm, durationMins });
          }

          if (routePolylineRef.current) {
            map.removeLayer(routePolylineRef.current);
          }

          routePolylineRef.current = L.polyline(latLngList, {
            color: '#10b981',
            weight: 5,
            opacity: 0.85,
            lineCap: 'round',
            lineJoin: 'round',
          }).addTo(map);
        } else {
          // Do NOT draw a fabricated straight-line route if OSRM cannot route along real roads
          if (routePolylineRef.current) {
            map.removeLayer(routePolylineRef.current);
            routePolylineRef.current = null;
          }
          setRouteInfo(null);
          setRouteStatus('UNAVAILABLE');
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        console.warn('[RealTrackingMap] OSRM road routing unavailable:', err);
        if (routePolylineRef.current) {
          map.removeLayer(routePolylineRef.current);
          routePolylineRef.current = null;
        }
        setRouteInfo(null);
        setRouteStatus('UNAVAILABLE');
      }
    };

    fetchRealRoute();

    return () => {
      controller.abort();
    };
  }, [
    storeLocation.lat,
    storeLocation.lng,
    customerLocation.lat,
    customerLocation.lng,
    riderLocation?.lat,
    riderLocation?.lng,
    activeStep,
  ]);

  const hasLiveRider = Boolean(
    riderLocation &&
    typeof riderLocation.lat === 'number' &&
    typeof riderLocation.lng === 'number' &&
    (riderLocation.lat !== 0 || riderLocation.lng !== 0)
  );

  return (
    <div className="relative w-full rounded-2xl overflow-hidden border border-border-primary bg-bg-tertiary shadow-subtle" style={{ height }}>
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Top-Left Status Badges: Clearly separate Live GPS from Estimated Road Route */}
      <div className="absolute top-3 left-3 z-[400] flex flex-col gap-1.5 max-w-[75%]">
        <div
          className={`bg-white/95 backdrop-blur px-3 py-1.5 rounded-xl text-[11px] font-extrabold shadow-md flex items-center gap-2 border ${
            hasLiveRider
              ? 'border-emerald-500/40 text-emerald-900'
              : 'border-amber-400 text-amber-900'
          }`}
        >
          <span className={`w-2 h-2 rounded-full ${hasLiveRider ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          <span>{hasLiveRider ? 'Live Rider GPS Active' : 'Live Rider GPS Unavailable'}</span>
        </div>

        {routeStatus === 'READY' && routeInfo && (
          <div className="bg-slate-900/90 text-white backdrop-blur px-3 py-1.5 rounded-xl text-[11px] font-bold shadow-md border border-slate-700">
            Est. Road Route: {routeInfo.distanceKm} km &bull; ~{routeInfo.durationMins} min
          </div>
        )}

        {routeStatus === 'UNAVAILABLE' && (
          <div className="bg-white/95 text-slate-700 backdrop-blur px-3 py-1.5 rounded-xl text-[11px] font-bold shadow-md border border-slate-300">
            Road route unavailable &mdash; showing GPS pins only
          </div>
        )}
      </div>

      {/* Top-Right Map View Switcher (Street / Satellite) */}
      <div className="absolute top-3 right-3 z-[400] flex bg-white/95 backdrop-blur rounded-xl border border-slate-200 shadow-md p-0.5 text-[10px] font-extrabold">
        <button
          type="button"
          onClick={() => setLayerMode('STREET')}
          className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
            layerMode === 'STREET' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Map
        </button>
        <button
          type="button"
          onClick={() => setLayerMode('SATELLITE')}
          className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
            layerMode === 'SATELLITE' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Satellite
        </button>
      </div>
    </div>
  );
};

export default RealTrackingMap;
