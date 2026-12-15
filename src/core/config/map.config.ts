/**
 * Centralized Map, Tile, and Routing Configuration
 *
 * Environment Separation:
 * - Development / Testing (default): ALWAYS uses free OpenStreetMap / Esri / public OSRM
 *   endpoints so local testing never incurs paid map or routing charges.
 * - Production / Launch: Only activates custom production tile/routing endpoints when
 *   BOTH `import.meta.env.PROD` is true AND `VITE_MAP_MODE === 'production'` is explicitly set.
 */

export type MapLayerMode = 'STREET' | 'SATELLITE';

export interface TileLayerConfig {
  url: string;
  attribution: string;
  maxZoom: number;
  subdomains?: string[];
}

export interface MapRuntimeConfig {
  mode: 'dev' | 'production';
  street: TileLayerConfig;
  satellite: TileLayerConfig;
  merchantStreet: TileLayerConfig;
  routingBaseUrl: string;
}

const FREE_DEV_DEFAULTS = {
  street: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    maxZoom: 19,
    subdomains: ['a', 'b', 'c'],
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution:
      'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    maxZoom: 19,
  },
  merchantStreet: {
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>',
    maxZoom: 19,
  },
  routingBaseUrl: 'https://router.project-osrm.org',
} as const;

export function getMapConfig(): MapRuntimeConfig {
  const isProductionBuild = Boolean(import.meta.env.PROD);
  const isProdMapExplicitlyEnabled = import.meta.env.VITE_MAP_MODE === 'production';

  // Hard safeguard: local development never uses paid/production tile or routing URLs
  if (!isProductionBuild || !isProdMapExplicitlyEnabled) {
    return {
      mode: 'dev',
      street: { ...FREE_DEV_DEFAULTS.street, subdomains: [...FREE_DEV_DEFAULTS.street.subdomains] },
      satellite: { ...FREE_DEV_DEFAULTS.satellite },
      merchantStreet: { ...FREE_DEV_DEFAULTS.merchantStreet },
      routingBaseUrl: FREE_DEV_DEFAULTS.routingBaseUrl,
    };
  }

  const customStreetUrl = import.meta.env.VITE_MAP_STREET_TILE_URL?.trim();
  const customStreetAttr = import.meta.env.VITE_MAP_STREET_ATTRIBUTION?.trim();
  const customSatUrl = import.meta.env.VITE_MAP_SATELLITE_TILE_URL?.trim();
  const customSatAttr = import.meta.env.VITE_MAP_SATELLITE_ATTRIBUTION?.trim();
  const customRoutingUrl = import.meta.env.VITE_ROUTING_API_URL?.trim();

  return {
    mode: 'production',
    street: customStreetUrl
      ? {
          url: customStreetUrl,
          attribution: customStreetAttr || FREE_DEV_DEFAULTS.street.attribution,
          maxZoom: 19,
        }
      : { ...FREE_DEV_DEFAULTS.street, subdomains: [...FREE_DEV_DEFAULTS.street.subdomains] },
    satellite: customSatUrl
      ? {
          url: customSatUrl,
          attribution: customSatAttr || FREE_DEV_DEFAULTS.satellite.attribution,
          maxZoom: 19,
        }
      : { ...FREE_DEV_DEFAULTS.satellite },
    merchantStreet: customStreetUrl
      ? {
          url: customStreetUrl,
          attribution: customStreetAttr || FREE_DEV_DEFAULTS.merchantStreet.attribution,
          maxZoom: 19,
        }
      : { ...FREE_DEV_DEFAULTS.merchantStreet },
    routingBaseUrl: (customRoutingUrl || FREE_DEV_DEFAULTS.routingBaseUrl).replace(/\/+$/, ''),
  };
}

export const mapConfig = getMapConfig();
